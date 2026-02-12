/**
 * =============================================================================
 * INSTRUMENTATION — Server-side + client-side tracking standards
 * =============================================================================
 *
 * Defines HOW events are collected, enriched, and dispatched from both the
 * client (browser/PWA) and server (API routes, background workers).
 *
 * ARCHITECTURE:
 *
 *   ┌──────────┐    ┌──────────────┐    ┌──────────────┐
 *   │  Client   │───►│  Collector   │───►│  Pipeline    │
 *   │  SDK      │    │  /api/events │    │  (Kafka/SQS) │
 *   └──────────┘    └──────────────┘    └──────────────┘
 *                          ▲
 *   ┌──────────┐          │
 *   │  Server   │──────────┘
 *   │  Emitter  │
 *   └──────────┘
 *
 * PRINCIPLES:
 *   1. Client SDK buffers and batches (reduce network calls in poor-connectivity museums)
 *   2. Server emitter is synchronous and non-blocking (fire-and-forget with retry)
 *   3. Both paths go through a single collector endpoint for normalization
 *   4. All events are enriched server-side (received_at, country, etc.)
 *   5. Privacy: PII is stripped/hashed before warehouse storage
 *
 * =============================================================================
 */

import type { EventContract, ContractProperty } from "./event-contracts";

// =============================================================================
// TYPES
// =============================================================================

export type InstrumentationSource = "client" | "server";
export type TransportMode = "beacon" | "fetch" | "websocket";
export type EnrichmentStage = "collection" | "pipeline" | "warehouse_load";

export interface InstrumentationConfig {
  source: InstrumentationSource;
  /** Collector endpoint URL */
  collectorEndpoint: string;
  /** Batch size before flushing */
  batchSize: number;
  /** Maximum time (ms) before flushing regardless of batch size */
  flushIntervalMs: number;
  /** Retry policy for failed sends */
  retryPolicy: RetryPolicy;
  /** Transport preference order */
  transportPreference: TransportMode[];
  /** Should events be persisted locally if send fails? */
  offlineQueueEnabled: boolean;
  /** Maximum offline queue size before dropping old events */
  maxOfflineQueueSize: number;
  /** Global properties to attach to every event */
  globalProperties: string[];
  /** Consent level required to send events */
  consentLevel: "essential" | "analytics" | "marketing";
}

export interface RetryPolicy {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  /** Use exponential backoff with jitter */
  backoffStrategy: "exponential_jitter" | "linear" | "fixed";
}

export interface EnrichmentRule {
  id: string;
  description: string;
  stage: EnrichmentStage;
  /** Property to add/modify */
  property: string;
  /** How the value is computed */
  source: string;
  /** Overwrite if already present? */
  overwrite: boolean;
}

export interface SamplingRule {
  /** Event name pattern (glob) */
  eventPattern: string;
  /** Sampling rate (0-1, where 1 = 100%) */
  sampleRate: number;
  /** Condition for applying this rule */
  condition?: string;
  /** Description */
  description: string;
}

export interface PrivacyRule {
  id: string;
  description: string;
  /** Property path to transform */
  propertyPath: string;
  /** Transform operation */
  operation: "hash_sha256" | "truncate" | "redact" | "generalize" | "drop";
  /** When to apply */
  stage: EnrichmentStage;
}

// =============================================================================
// CLIENT SDK CONFIGURATION
// =============================================================================

export const CLIENT_INSTRUMENTATION: InstrumentationConfig = {
  source: "client",
  collectorEndpoint: "/api/events/collect",
  batchSize: 10,
  flushIntervalMs: 5000,
  retryPolicy: {
    maxRetries: 3,
    baseDelayMs: 1000,
    maxDelayMs: 30000,
    backoffStrategy: "exponential_jitter",
  },
  transportPreference: ["beacon", "fetch"],
  offlineQueueEnabled: true,
  maxOfflineQueueSize: 500,
  globalProperties: [
    "device_type",
    "platform",
    "app_version",
    "locale",
    "session_id",
    "screen_width",
    "screen_height",
  ],
  consentLevel: "analytics",
};

// =============================================================================
// SERVER EMITTER CONFIGURATION
// =============================================================================

export const SERVER_INSTRUMENTATION: InstrumentationConfig = {
  source: "server",
  collectorEndpoint: "internal://event-bus",
  batchSize: 50,
  flushIntervalMs: 1000,
  retryPolicy: {
    maxRetries: 5,
    baseDelayMs: 500,
    maxDelayMs: 15000,
    backoffStrategy: "exponential_jitter",
  },
  transportPreference: ["fetch"],
  offlineQueueEnabled: false,
  maxOfflineQueueSize: 0,
  globalProperties: [
    "server_version",
    "deployment_id",
    "region",
  ],
  consentLevel: "essential",
};

// =============================================================================
// ENRICHMENT RULES
// =============================================================================

export const ENRICHMENT_RULES: EnrichmentRule[] = [
  // ── Collection-time enrichment (at /api/events/collect) ──
  {
    id: "enrich_received_at",
    description: "Stamp server receive time for latency measurement",
    stage: "collection",
    property: "received_at",
    source: "Date.now() at collection endpoint",
    overwrite: true,
  },
  {
    id: "enrich_country",
    description: "Infer country from request IP using MaxMind GeoIP",
    stage: "collection",
    property: "country",
    source: "geoip_lookup(request.ip)",
    overwrite: false,
  },
  {
    id: "enrich_user_agent",
    description: "Parse user-agent into structured device info",
    stage: "collection",
    property: "parsed_ua",
    source: "ua_parser(request.headers['user-agent'])",
    overwrite: true,
  },

  // ── Pipeline enrichment (Kafka consumer / Lambda) ────────
  {
    id: "enrich_user_segment",
    description: "Add user's subscription tier and cohort from user service",
    stage: "pipeline",
    property: "user_segment",
    source: "user_service.getSegment(event.user_id)",
    overwrite: true,
  },
  {
    id: "enrich_experiment_variants",
    description: "Attach active experiment variants for this user",
    stage: "pipeline",
    property: "experiment_variants",
    source: "experiment_service.getActiveVariants(event.user_id)",
    overwrite: true,
  },
  {
    id: "enrich_museum_metadata",
    description: "Add museum region, tier, and partner status",
    stage: "pipeline",
    property: "museum_metadata",
    source: "partner_service.getMuseumMeta(event.museum_id)",
    overwrite: false,
  },

  // ── Warehouse-load enrichment ────────────────────────────
  {
    id: "enrich_session_sequence",
    description: "Add event sequence number within session for ordering",
    stage: "warehouse_load",
    property: "session_event_seq",
    source: "ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY timestamp)",
    overwrite: true,
  },
  {
    id: "enrich_days_since_signup",
    description: "Calculate days since user signup for cohort analysis",
    stage: "warehouse_load",
    property: "days_since_signup",
    source: "DATEDIFF(day, users.created_at, event.timestamp)",
    overwrite: true,
  },
];

// =============================================================================
// SAMPLING RULES (high-volume events can be sampled)
// =============================================================================

export const SAMPLING_RULES: SamplingRule[] = [
  {
    eventPattern: "session.*",
    sampleRate: 1.0,
    description: "Session events: always track (critical for DAU/MAU)",
  },
  {
    eventPattern: "tour.*",
    sampleRate: 1.0,
    description: "Tour events: always track (core product funnel)",
  },
  {
    eventPattern: "checkout.*",
    sampleRate: 1.0,
    description: "Checkout events: always track (revenue-critical)",
  },
  {
    eventPattern: "stop.audio.play",
    sampleRate: 0.5,
    condition: "user.plan === 'free' AND total_events_in_session > 100",
    description: "Heavy audio play events from free users can be sampled at 50%",
  },
  {
    eventPattern: "system.error",
    sampleRate: 1.0,
    description: "Errors: always track (reliability-critical)",
  },
];

// =============================================================================
// PRIVACY RULES
// =============================================================================

export const PRIVACY_RULES: PrivacyRule[] = [
  {
    id: "hash_user_id_warehouse",
    description: "Hash user_id before warehouse storage for analytics (keep raw in operational DB)",
    propertyPath: "user_id",
    operation: "hash_sha256",
    stage: "warehouse_load",
  },
  {
    id: "truncate_ip",
    description: "Truncate IP address to /24 subnet for GeoIP, then drop",
    propertyPath: "request_ip",
    operation: "truncate",
    stage: "collection",
  },
  {
    id: "redact_error_pii",
    description: "Redact any email patterns in error messages",
    propertyPath: "error_message",
    operation: "redact",
    stage: "collection",
  },
  {
    id: "drop_raw_ua",
    description: "Drop raw user-agent after parsing (fingerprinting risk)",
    propertyPath: "raw_user_agent",
    operation: "drop",
    stage: "pipeline",
  },
];

// =============================================================================
// IMPLEMENTATION STANDARDS
// =============================================================================

export interface TrackingImplementationPlan {
  eventName: string;
  clientOrServer: InstrumentationSource;
  triggerDescription: string;
  codeLocation: string;
  testStrategy: string;
  rolloutPlan: string;
}

export const TRACKING_PLAN: TrackingImplementationPlan[] = [
  {
    eventName: "tour.started",
    clientOrServer: "server",
    triggerDescription: "Fired when /api/tour/generate returns successfully and tour ID is assigned",
    codeLocation: "src/app/api/tour/generate/route.ts — after successful tour creation",
    testStrategy: "Integration test verifying event emitted with correct tour_id and museum_id",
    rolloutPlan: "Phase 1: shadow mode (emit but don't consume), Phase 2: activate consumers",
  },
  {
    eventName: "tour.completed",
    clientOrServer: "client",
    triggerDescription: "Fired when user visits ≥ 80% of stops OR explicitly ends tour",
    codeLocation: "src/components/TourPlayer.tsx — useEffect on stop completion count",
    testStrategy: "Unit test for completion threshold, e2e test for full tour flow",
    rolloutPlan: "Phase 1: dual-emit (client + server verification), Phase 2: client-only",
  },
  {
    eventName: "checkout.completed",
    clientOrServer: "server",
    triggerDescription: "Fired on Stripe webhook confirmation (payment_intent.succeeded)",
    codeLocation: "src/app/api/webhooks/stripe/route.ts — after payment confirmation",
    testStrategy: "Webhook replay test with Stripe test fixtures",
    rolloutPlan: "Phase 1: idempotent emit (dedup by stripe_payment_intent_id)",
  },
  {
    eventName: "session.started",
    clientOrServer: "client",
    triggerDescription: "Fired on app mount if no active session, or after 30m inactivity",
    codeLocation: "src/lib/analytics/session-manager.ts — onSessionStart callback",
    testStrategy: "Test session timeout logic, test offline→online resume",
    rolloutPlan: "Phase 1: immediate (critical for DAU calculation)",
  },
  {
    eventName: "partner.tour_served",
    clientOrServer: "server",
    triggerDescription: "Fired alongside tour.started for tours at partner museums",
    codeLocation: "src/app/api/tour/generate/route.ts — after partner check",
    testStrategy: "Verify event only emitted for partner museums (not all museums)",
    rolloutPlan: "Phase 1: shadow mode for partner reconciliation testing",
  },
  {
    eventName: "system.error",
    clientOrServer: "server",
    triggerDescription: "Fired on unhandled exceptions and explicit error logging",
    codeLocation: "src/lib/error-handler.ts — global error boundary + API error handler",
    testStrategy: "Inject errors and verify event emission with correct severity",
    rolloutPlan: "Phase 1: immediate (critical for reliability)",
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Calculate jitter delay for retries */
export function calculateRetryDelay(attempt: number, policy: RetryPolicy): number {
  if (policy.backoffStrategy === "fixed") return policy.baseDelayMs;
  if (policy.backoffStrategy === "linear") return Math.min(policy.baseDelayMs * attempt, policy.maxDelayMs);

  // exponential_jitter
  const exponentialDelay = policy.baseDelayMs * Math.pow(2, attempt);
  const capped = Math.min(exponentialDelay, policy.maxDelayMs);
  const jitter = capped * (0.5 + Math.random() * 0.5);
  return Math.round(jitter);
}

/** Determine sampling rate for an event */
export function getSamplingRate(eventName: string): number {
  for (const rule of SAMPLING_RULES) {
    const pattern = rule.eventPattern.replace("*", ".*");
    if (new RegExp(`^${pattern}$`).test(eventName)) {
      return rule.sampleRate;
    }
  }
  return 1.0; // default: track everything
}

/** Get enrichment rules for a specific stage */
export function getEnrichmentsByStage(stage: EnrichmentStage): EnrichmentRule[] {
  return ENRICHMENT_RULES.filter((r) => r.stage === stage);
}

/** Get privacy rules for a specific stage */
export function getPrivacyRulesByStage(stage: EnrichmentStage): PrivacyRule[] {
  return PRIVACY_RULES.filter((r) => r.stage === stage);
}

/** Get tracking plan entry for an event */
export function getTrackingPlan(eventName: string): TrackingImplementationPlan | undefined {
  return TRACKING_PLAN.find((p) => p.eventName === eventName);
}

/** Validate that all contracted events have tracking plans */
export function findUnplannedEvents(contracts: EventContract[]): string[] {
  const planned = new Set(TRACKING_PLAN.map((p) => p.eventName));
  return contracts.filter((c) => !planned.has(c.name)).map((c) => c.name);
}
