/**
 * =============================================================================
 * EVENT CONTRACTS — Unified event schema with versioning and ownership
 * =============================================================================
 *
 * Every analytics event at MuseStream has a CONTRACT:
 *   - Schema: typed properties with required/optional semantics
 *   - Version: semver for backward-compatible evolution
 *   - Owner: team responsible for correctness
 *   - SLA: expected volume, latency, and quality
 *   - Consumers: downstream systems that depend on this event
 *
 * CONTRACT RULES:
 *   1. Adding an optional property is a MINOR version bump (non-breaking)
 *   2. Removing a property or changing its type is a MAJOR version bump (breaking)
 *   3. Breaking changes require 2-week deprecation notice to all consumers
 *   4. Every event MUST have: event_id, event_name, timestamp, user_id, session_id
 *   5. Event names follow {domain}.{action} convention (e.g., tour.started)
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type PropertyType = "string" | "number" | "boolean" | "iso_timestamp" | "uuid" | "enum" | "array" | "object";
export type EventDomain = "user" | "tour" | "stop" | "audio" | "paywall" | "checkout" | "subscription" | "session" | "qa" | "referral" | "partner" | "system";
export type OwnerTeam = "product" | "growth" | "engineering" | "partnerships" | "platform";

export interface EventContract {
  /** Unique event name: {domain}.{action} */
  name: string;
  /** Human-readable description */
  description: string;
  /** Event domain */
  domain: EventDomain;
  /** Schema version (semver) */
  version: string;
  /** Team responsible for this event's correctness */
  owner: OwnerTeam;
  /** When this contract was last updated */
  lastUpdated: string;

  // ── Schema ────────────────────────────────────────────────
  /** Common envelope properties (always present) */
  envelope: EnvelopeSchema;
  /** Event-specific properties */
  properties: ContractProperty[];

  // ── Downstream ────────────────────────────────────────────
  /** Systems that consume this event */
  consumers: ContractConsumer[];
  /** Which funnel(s) this event participates in */
  funnels: string[];

  // ── SLA ───────────────────────────────────────────────────
  /** Expected events per day (order of magnitude) */
  expectedVolumePerDay: string;
  /** Maximum acceptable end-to-end latency (event → warehouse) */
  maxLatencyMs: number;
  /** Is this a critical event (triggers alerts if missing)? */
  critical: boolean;

  // ── Validation ────────────────────────────────────────────
  /** Validation rules beyond type checking */
  validationRules: ValidationRule[];
}

export interface EnvelopeSchema {
  event_id: { type: "uuid"; description: string };
  event_name: { type: "string"; description: string };
  timestamp: { type: "iso_timestamp"; description: string };
  user_id: { type: "string"; description: string };
  session_id: { type: "uuid"; description: string };
  /** Additional envelope fields */
  extra: ContractProperty[];
}

export interface ContractProperty {
  name: string;
  type: PropertyType;
  required: boolean;
  description: string;
  example: string;
  /** Allowed values for enum type */
  enumValues?: string[];
  /** Validation rule (regex, range, etc.) */
  validation?: string;
  /** Added in version */
  addedInVersion: string;
  /** Deprecated in version (if applicable) */
  deprecatedInVersion?: string;
}

export interface ContractConsumer {
  system: string;
  /** How this consumer uses the event */
  usage: string;
  /** Whether this consumer is critical (blocking) */
  critical: boolean;
}

export interface ValidationRule {
  id: string;
  description: string;
  /** Expression (pseudo-code) */
  expression: string;
  severity: "error" | "warning";
}

// =============================================================================
// STANDARD ENVELOPE
// =============================================================================

export const STANDARD_ENVELOPE: EnvelopeSchema = {
  event_id: { type: "uuid", description: "Unique identifier for this event instance (UUIDv4)" },
  event_name: { type: "string", description: "Event name matching the contract (e.g., tour.started)" },
  timestamp: { type: "iso_timestamp", description: "ISO 8601 timestamp when the event occurred on the client/server" },
  user_id: { type: "string", description: "Authenticated user ID (anonymous ID for unauthenticated)" },
  session_id: { type: "uuid", description: "Session identifier linking events within a visit" },
  extra: [
    { name: "device_type", type: "enum", required: true, description: "Device category", example: "mobile", enumValues: ["mobile", "tablet", "desktop"], addedInVersion: "1.0.0" },
    { name: "platform", type: "enum", required: true, description: "Client platform", example: "web", enumValues: ["web", "ios_pwa", "android_pwa"], addedInVersion: "1.0.0" },
    { name: "app_version", type: "string", required: true, description: "Application version", example: "2.4.1", addedInVersion: "1.0.0" },
    { name: "locale", type: "string", required: true, description: "User's locale (BCP 47)", example: "en-US", addedInVersion: "1.0.0" },
    { name: "country", type: "string", required: false, description: "Inferred country (server-side)", example: "US", addedInVersion: "1.0.0" },
    { name: "schema_version", type: "string", required: true, description: "Version of this event's schema", example: "1.2.0", addedInVersion: "1.0.0" },
    { name: "received_at", type: "iso_timestamp", required: false, description: "Server receive timestamp (added server-side)", example: "2026-02-12T10:00:01Z", addedInVersion: "1.0.0" },
  ],
};

// =============================================================================
// EVENT CONTRACT CATALOG
// =============================================================================

export const EVENT_CONTRACTS: EventContract[] = [
  // ── Tour Lifecycle ────────────────────────────────────────
  {
    name: "tour.started",
    description: "User initiated a museum tour. Marks the beginning of a tour session.",
    domain: "tour",
    version: "1.2.0",
    owner: "product",
    lastUpdated: "2026-02-01",
    envelope: STANDARD_ENVELOPE,
    properties: [
      { name: "tour_id", type: "uuid", required: true, description: "Unique tour identifier", example: "t-abc123", addedInVersion: "1.0.0" },
      { name: "museum_id", type: "string", required: true, description: "Museum identifier", example: "met-museum", addedInVersion: "1.0.0" },
      { name: "museum_name", type: "string", required: true, description: "Museum display name", example: "The Metropolitan Museum of Art", addedInVersion: "1.1.0" },
      { name: "tour_style", type: "enum", required: true, description: "Selected tour style", example: "standard", enumValues: ["quick", "standard", "deep_dive"], addedInVersion: "1.0.0" },
      { name: "planned_stops", type: "number", required: true, description: "Number of stops in tour", example: "12", addedInVersion: "1.0.0" },
      { name: "is_first_tour", type: "boolean", required: true, description: "Is this the user's first tour ever", example: "true", addedInVersion: "1.0.0" },
      { name: "plan", type: "enum", required: true, description: "User's subscription plan", example: "free", enumValues: ["free", "plus", "pro"], addedInVersion: "1.0.0" },
      { name: "audience_mode", type: "enum", required: true, description: "Tour audience mode", example: "adult", enumValues: ["adult", "family", "expert", "accessibility"], addedInVersion: "1.2.0" },
      { name: "language", type: "string", required: true, description: "Narration language (BCP 47)", example: "en-US", addedInVersion: "1.0.0" },
    ],
    consumers: [
      { system: "warehouse", usage: "Funnel analysis, cohort creation", critical: true },
      { system: "real_time_dashboard", usage: "Live tour count", critical: false },
      { system: "experiment_engine", usage: "Variant exposure tracking", critical: true },
      { system: "partner_reporting", usage: "Museum partner tour counts", critical: true },
    ],
    funnels: ["signup_to_tour", "tour_to_completion", "visitor_to_paid"],
    expectedVolumePerDay: "5,000-20,000",
    maxLatencyMs: 5000,
    critical: true,
    validationRules: [
      { id: "ts_not_future", description: "Timestamp must not be in the future", expression: "timestamp <= now() + 60s", severity: "error" },
      { id: "planned_stops_range", description: "Planned stops must be 1-50", expression: "planned_stops >= 1 AND planned_stops <= 50", severity: "error" },
    ],
  },

  {
    name: "tour.completed",
    description: "User completed a tour (visited >= 80% of planned stops).",
    domain: "tour",
    version: "1.1.0",
    owner: "product",
    lastUpdated: "2026-01-15",
    envelope: STANDARD_ENVELOPE,
    properties: [
      { name: "tour_id", type: "uuid", required: true, description: "Tour identifier", example: "t-abc123", addedInVersion: "1.0.0" },
      { name: "museum_id", type: "string", required: true, description: "Museum identifier", example: "met-museum", addedInVersion: "1.0.0" },
      { name: "stops_visited", type: "number", required: true, description: "Stops actually visited", example: "10", addedInVersion: "1.0.0" },
      { name: "planned_stops", type: "number", required: true, description: "Total planned stops", example: "12", addedInVersion: "1.0.0" },
      { name: "completion_pct", type: "number", required: true, description: "Completion percentage", example: "83", addedInVersion: "1.0.0" },
      { name: "duration_minutes", type: "number", required: true, description: "Total tour duration in minutes", example: "45", addedInVersion: "1.0.0" },
      { name: "audio_minutes", type: "number", required: true, description: "Total audio listened", example: "30", addedInVersion: "1.0.0" },
      { name: "rating", type: "number", required: false, description: "User's post-tour rating (1-5)", example: "4", validation: "rating >= 1 AND rating <= 5", addedInVersion: "1.1.0" },
      { name: "audience_mode", type: "enum", required: true, description: "Tour audience mode", example: "adult", enumValues: ["adult", "family", "expert", "accessibility"], addedInVersion: "1.1.0" },
    ],
    consumers: [
      { system: "warehouse", usage: "Completion funnel, retention, NPS", critical: true },
      { system: "partner_reporting", usage: "Museum completion rates", critical: true },
      { system: "churn_detection", usage: "Engagement signal", critical: false },
    ],
    funnels: ["tour_to_completion", "activation_funnel"],
    expectedVolumePerDay: "3,000-15,000",
    maxLatencyMs: 5000,
    critical: true,
    validationRules: [
      { id: "completion_range", description: "Completion percentage 0-100", expression: "completion_pct >= 0 AND completion_pct <= 100", severity: "error" },
      { id: "duration_positive", description: "Duration must be positive", expression: "duration_minutes > 0", severity: "error" },
      { id: "stops_lte_planned", description: "Visited stops <= planned stops", expression: "stops_visited <= planned_stops", severity: "warning" },
    ],
  },

  // ── Monetization ──────────────────────────────────────────
  {
    name: "checkout.completed",
    description: "User completed a purchase (subscription or one-time).",
    domain: "checkout",
    version: "1.0.0",
    owner: "growth",
    lastUpdated: "2026-01-20",
    envelope: STANDARD_ENVELOPE,
    properties: [
      { name: "plan_id", type: "enum", required: true, description: "Plan purchased", example: "plus", enumValues: ["plus", "pro"], addedInVersion: "1.0.0" },
      { name: "billing_cycle", type: "enum", required: true, description: "Billing cycle", example: "monthly", enumValues: ["monthly", "annual"], addedInVersion: "1.0.0" },
      { name: "amount_cents", type: "number", required: true, description: "Payment amount in cents", example: "999", addedInVersion: "1.0.0" },
      { name: "currency", type: "string", required: true, description: "Currency code (ISO 4217)", example: "USD", addedInVersion: "1.0.0" },
      { name: "is_trial_conversion", type: "boolean", required: true, description: "Was this a trial-to-paid conversion", example: "true", addedInVersion: "1.0.0" },
      { name: "source", type: "enum", required: true, description: "Checkout initiation source", example: "paywall", enumValues: ["paywall", "pricing_page", "settings", "upgrade_nudge"], addedInVersion: "1.0.0" },
      { name: "stripe_payment_intent_id", type: "string", required: true, description: "Stripe payment intent for reconciliation", example: "pi_abc123", addedInVersion: "1.0.0" },
    ],
    consumers: [
      { system: "warehouse", usage: "Revenue, ARPU, conversion analysis", critical: true },
      { system: "billing", usage: "Payment reconciliation", critical: true },
      { system: "experiment_engine", usage: "Monetization experiment outcomes", critical: true },
      { system: "real_time_dashboard", usage: "Live revenue ticker", critical: false },
    ],
    funnels: ["visitor_to_paid", "trial_to_paid"],
    expectedVolumePerDay: "100-500",
    maxLatencyMs: 3000,
    critical: true,
    validationRules: [
      { id: "amount_positive", description: "Amount must be positive", expression: "amount_cents > 0", severity: "error" },
      { id: "stripe_id_format", description: "Stripe ID must start with pi_", expression: "stripe_payment_intent_id starts with 'pi_'", severity: "error" },
    ],
  },

  // ── Session / Engagement ──────────────────────────────────
  {
    name: "session.started",
    description: "User opened the app / navigated to MuseStream.",
    domain: "session",
    version: "1.0.0",
    owner: "engineering",
    lastUpdated: "2026-01-10",
    envelope: STANDARD_ENVELOPE,
    properties: [
      { name: "entry_point", type: "enum", required: true, description: "How the user entered", example: "direct", enumValues: ["direct", "qr_code", "deep_link", "pwa_icon", "push_notification"], addedInVersion: "1.0.0" },
      { name: "is_returning", type: "boolean", required: true, description: "Returning within 7 days", example: "true", addedInVersion: "1.0.0" },
      { name: "days_since_last_session", type: "number", required: false, description: "Days since last session", example: "3", addedInVersion: "1.0.0" },
      { name: "network_type", type: "enum", required: false, description: "Connection type", example: "wifi", enumValues: ["wifi", "4g", "3g", "2g", "offline"], addedInVersion: "1.0.0" },
    ],
    consumers: [
      { system: "warehouse", usage: "DAU/WAU/MAU, session analytics", critical: true },
      { system: "real_time_dashboard", usage: "Concurrent users", critical: false },
    ],
    funnels: ["activation_funnel"],
    expectedVolumePerDay: "10,000-50,000",
    maxLatencyMs: 5000,
    critical: true,
    validationRules: [],
  },

  // ── Partner ───────────────────────────────────────────────
  {
    name: "partner.tour_served",
    description: "A tour was served at a partner museum (for partner reporting and revenue share).",
    domain: "partner",
    version: "1.0.0",
    owner: "partnerships",
    lastUpdated: "2026-02-01",
    envelope: STANDARD_ENVELOPE,
    properties: [
      { name: "partner_id", type: "string", required: true, description: "Partner museum ID", example: "partner-met", addedInVersion: "1.0.0" },
      { name: "museum_id", type: "string", required: true, description: "Museum identifier", example: "met-museum", addedInVersion: "1.0.0" },
      { name: "tour_id", type: "uuid", required: true, description: "Tour identifier", example: "t-abc123", addedInVersion: "1.0.0" },
      { name: "tour_type", type: "enum", required: true, description: "Tour type", example: "standard", enumValues: ["quick", "standard", "deep_dive", "custom"], addedInVersion: "1.0.0" },
      { name: "is_paid_user", type: "boolean", required: true, description: "User is on a paid plan", example: "false", addedInVersion: "1.0.0" },
    ],
    consumers: [
      { system: "warehouse", usage: "Partner QBR reporting", critical: true },
      { system: "partner_dashboard", usage: "Real-time tour counts", critical: false },
    ],
    funnels: [],
    expectedVolumePerDay: "5,000-20,000",
    maxLatencyMs: 10000,
    critical: false,
    validationRules: [],
  },

  // ── System Health ─────────────────────────────────────────
  {
    name: "system.error",
    description: "An error occurred in the application (client or server).",
    domain: "system",
    version: "1.0.0",
    owner: "engineering",
    lastUpdated: "2026-01-10",
    envelope: STANDARD_ENVELOPE,
    properties: [
      { name: "error_type", type: "string", required: true, description: "Error classification", example: "api_timeout", addedInVersion: "1.0.0" },
      { name: "error_message", type: "string", required: true, description: "Error message (sanitized, no PII)", example: "TTS provider timeout after 5000ms", addedInVersion: "1.0.0" },
      { name: "error_stack", type: "string", required: false, description: "Stack trace (truncated)", example: "at TTSService.synthesize...", addedInVersion: "1.0.0" },
      { name: "severity", type: "enum", required: true, description: "Error severity", example: "error", enumValues: ["warning", "error", "critical"], addedInVersion: "1.0.0" },
      { name: "source", type: "enum", required: true, description: "Client or server", example: "server", enumValues: ["client", "server"], addedInVersion: "1.0.0" },
      { name: "endpoint", type: "string", required: false, description: "API endpoint if applicable", example: "/api/voice/tts", addedInVersion: "1.0.0" },
    ],
    consumers: [
      { system: "real_time_dashboard", usage: "Error rate monitoring", critical: true },
      { system: "alerting", usage: "Error spike detection", critical: true },
      { system: "warehouse", usage: "Error trend analysis", critical: false },
    ],
    funnels: [],
    expectedVolumePerDay: "500-5,000",
    maxLatencyMs: 2000,
    critical: true,
    validationRules: [
      { id: "no_pii_in_message", description: "Error message must not contain emails or user IDs", expression: "error_message NOT MATCHES /[a-z]+@[a-z]+/", severity: "error" },
    ],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get an event contract by name */
export function getContract(name: string): EventContract | undefined {
  return EVENT_CONTRACTS.find((c) => c.name === name);
}

/** Get all contracts for a domain */
export function getContractsByDomain(domain: EventDomain): EventContract[] {
  return EVENT_CONTRACTS.filter((c) => c.domain === domain);
}

/** Get all critical contracts */
export function getCriticalContracts(): EventContract[] {
  return EVENT_CONTRACTS.filter((c) => c.critical);
}

/** Get all contracts owned by a team */
export function getContractsByOwner(owner: OwnerTeam): EventContract[] {
  return EVENT_CONTRACTS.filter((c) => c.owner === owner);
}

/** Validate an event payload against its contract */
export function validateEvent(
  eventName: string,
  payload: Record<string, unknown>,
): { valid: boolean; errors: string[] } {
  const contract = EVENT_CONTRACTS.find((c) => c.name === eventName);
  if (!contract) return { valid: false, errors: [`Unknown event: ${eventName}`] };

  const errors: string[] = [];

  for (const prop of contract.properties) {
    if (prop.required && !(prop.name in payload)) {
      errors.push(`Missing required property: ${prop.name}`);
    }
    if (prop.name in payload) {
      const value = payload[prop.name];
      if (prop.enumValues && typeof value === "string" && !prop.enumValues.includes(value)) {
        errors.push(`Invalid enum value for ${prop.name}: "${value}" (allowed: ${prop.enumValues.join(", ")})`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/** Get all consumers across all contracts */
export function getAllConsumers(): string[] {
  const consumers = new Set<string>();
  for (const contract of EVENT_CONTRACTS) {
    for (const consumer of contract.consumers) {
      consumers.add(consumer.system);
    }
  }
  return [...consumers].sort();
}

/** Check if a schema change is backward-compatible */
export function isBackwardCompatible(
  oldProperties: ContractProperty[],
  newProperties: ContractProperty[],
): { compatible: boolean; breakingChanges: string[] } {
  const breakingChanges: string[] = [];

  for (const oldProp of oldProperties) {
    const newProp = newProperties.find((p) => p.name === oldProp.name);
    if (!newProp) {
      breakingChanges.push(`Removed property: ${oldProp.name}`);
    } else if (newProp.type !== oldProp.type) {
      breakingChanges.push(`Changed type of ${oldProp.name}: ${oldProp.type} → ${newProp.type}`);
    } else if (newProp.required && !oldProp.required) {
      breakingChanges.push(`Made optional property required: ${oldProp.name}`);
    }
  }

  return { compatible: breakingChanges.length === 0, breakingChanges };
}
