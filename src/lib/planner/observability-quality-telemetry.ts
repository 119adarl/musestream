/**
 * =============================================================================
 * OBSERVABILITY & QUALITY TELEMETRY
 * =============================================================================
 *
 * Agent P19: Structured telemetry events for tour generation, quality gates,
 * refusals, Q&A grounding, and scan OCR outcomes.
 *
 * DESIGN:
 *   1. Typed event schema — every event has a category, type, and payload
 *   2. PII scrubbing      — IP addresses, emails, phone numbers, names are
 *                            stripped before any event is emitted
 *   3. Privacy-first      — NO user content (questions, narration text) is
 *                            logged; only metadata (length, language, flags)
 *   4. Minimal footprint  — JSON-structured events ready for any backend
 *                            (stdout, DataDog, PostHog, BigQuery)
 *
 * HARD FAIL:
 *   Logging sensitive content or user PII. An event payload must NEVER contain
 *   email addresses, IP addresses, phone numbers, visitor names, question text,
 *   narration text, or any free-form user input.
 *
 * =============================================================================
 */

import type { Language } from "../i18n/languages";

// =============================================================================
// EVENT CATEGORIES & TYPES
// =============================================================================

/** Top-level event categories */
export type EventCategory =
  | "tour_generation"
  | "quality_gate"
  | "refusal"
  | "qa"
  | "scan_ocr";

/** Fine-grained event types within each category */
export type TourGenEventType = "tour_gen_start" | "tour_gen_end";
export type QualityGateEventType = "quality_gate_pass" | "quality_gate_reject";
export type RefusalEventType = "refusal_triggered";
export type QAEventType = "qa_grounded" | "qa_refused" | "qa_uncertain";
export type ScanEventType = "scan_ocr_success" | "scan_ocr_no_match" | "scan_ocr_error";

export type EventType =
  | TourGenEventType
  | QualityGateEventType
  | RefusalEventType
  | QAEventType
  | ScanEventType;

// =============================================================================
// EVENT PAYLOADS (privacy-safe, no PII, no user content)
// =============================================================================

/** Tour generation started */
export interface TourGenStartPayload {
  museumId: string;
  language: Language;
  tourMode: string;
  targetStops: number;
  requestedDurationMin: number;
  /** Opaque session hash — NOT a real session ID */
  sessionHash: string;
}

/** Tour generation completed */
export interface TourGenEndPayload {
  museumId: string;
  language: Language;
  tourMode: string;
  actualStops: number;
  durationMin: number;
  themeId: string;
  /** Milliseconds from start to end */
  latencyMs: number;
  /** Was the tour successful? */
  success: boolean;
  /** Error code if failed (NO error messages — codes only) */
  errorCode?: string;
  sessionHash: string;
}

/** Quality gate pass */
export interface QualityGatePassPayload {
  museumId: string;
  stopCount: number;
  overallScore: number;
  /** Which checks passed */
  checksPass: string[];
}

/** Quality gate rejection */
export interface QualityGateRejectPayload {
  museumId: string;
  stopCount: number;
  /** Structured reason code (e.g. INSUFFICIENT_STOPS, SCRIPT_TOO_SHORT) */
  reasonCode: string;
  /** Numeric score from the gate */
  score: number;
  /** How many checks failed */
  failedCheckCount: number;
  /** Which checks failed (codes only, no content) */
  failedChecks: string[];
}

/** Refusal event — guide refused to state a claim */
export interface RefusalPayload {
  museumId: string;
  /** What category of refusal */
  refusalCategory: "time-sensitive" | "ungrounded" | "low-confidence" | "fabrication" | "out-of-scope" | "cultural-sensitivity";
  /** Where in the pipeline */
  pipelineStage: string;
  language: Language;
  /** Length of the refused content (NOT the content itself) */
  refusedContentLength: number;
}

/** Q&A grounded — answer was backed by data */
export interface QAGroundedPayload {
  museumId: string;
  /** Question length (NOT the question text) */
  questionLength: number;
  language: Language;
  /** Answer length (NOT the answer text) */
  answerLength: number;
  /** Source types used */
  sourceTypes: string[];
  /** Was uncertainty expressed? */
  uncertaintyExpressed: boolean;
  /** Confidence level */
  confidenceLevel: "high" | "medium" | "low";
}

/** Q&A refused — no grounded answer available */
export interface QARefusedPayload {
  museumId: string;
  questionLength: number;
  language: Language;
  /** Why was it refused */
  refusalReason: "no-data" | "out-of-scope" | "fabrication-risk" | "cultural-sensitivity";
}

/** Q&A uncertain — partial answer with hedging */
export interface QAUncertainPayload {
  museumId: string;
  questionLength: number;
  language: Language;
  answerLength: number;
  /** What data was available */
  availableSourceCount: number;
}

/** Scan OCR success */
export interface ScanOCRSuccessPayload {
  museumId: string;
  /** Number of characters extracted */
  extractedCharCount: number;
  /** Number of matches found */
  matchCount: number;
  /** Top match confidence */
  topConfidence: number;
  /** Was auto-narrate triggered? */
  autoNarrate: boolean;
}

/** Scan OCR no match */
export interface ScanOCRNoMatchPayload {
  museumId: string;
  extractedCharCount: number;
  /** Reason no match was found */
  reason: "low-confidence" | "no-text-extracted" | "no-catalog-match";
}

/** Scan OCR error */
export interface ScanOCRErrorPayload {
  museumId: string;
  /** Error code only, NOT the message */
  errorCode: string;
}

/** Union of all payloads */
export type EventPayload =
  | TourGenStartPayload
  | TourGenEndPayload
  | QualityGatePassPayload
  | QualityGateRejectPayload
  | RefusalPayload
  | QAGroundedPayload
  | QARefusedPayload
  | QAUncertainPayload
  | ScanOCRSuccessPayload
  | ScanOCRNoMatchPayload
  | ScanOCRErrorPayload;

// =============================================================================
// STRUCTURED EVENT
// =============================================================================

export interface TelemetryEvent {
  /** ISO 8601 timestamp */
  timestamp: string;
  /** Event category */
  category: EventCategory;
  /** Specific event type */
  type: EventType;
  /** Structured payload (already PII-scrubbed) */
  payload: EventPayload;
  /** Schema version for forward compatibility */
  schemaVersion: number;
}

/** Current schema version */
export const TELEMETRY_SCHEMA_VERSION = 1;

// =============================================================================
// PII DETECTION & SCRUBBING
// =============================================================================

/** Patterns that match PII — these must NEVER appear in event payloads */
const PII_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, label: "email" },
  { pattern: /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, label: "ipv4" },
  { pattern: /\b[0-9a-fA-F]{1,4}(:[0-9a-fA-F]{1,4}){7}\b/g, label: "ipv6" },
  { pattern: /\b(\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,5}\b/g, label: "phone" },
  { pattern: /\b\d{3}-\d{2}-\d{4}\b/g, label: "ssn" },
  { pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, label: "credit-card" },
  { pattern: /\bx-forwarded-for\s*:\s*[^\s,]+/gi, label: "forwarded-ip" },
  { pattern: /\bx-real-ip\s*:\s*[^\s,]+/gi, label: "real-ip" },
  { pattern: /\bx-visitor-id\s*:\s*[^\s,]+/gi, label: "visitor-id-header" },
];

/** Sensitive field names that should never appear as keys in a payload */
const SENSITIVE_FIELD_NAMES = new Set([
  "email", "phone", "name", "firstName", "lastName", "fullName",
  "ip", "ipAddress", "address", "streetAddress", "zipCode", "postalCode",
  "ssn", "socialSecurity", "creditCard", "cardNumber",
  "password", "secret", "token", "apiKey", "authToken",
  "questionText", "answerText", "userInput", "narrationText",
  "conversationHistory", "chatHistory", "messageBody",
  "visitorId", "userId", "userAgent",
  "ocrText", "extractedText", "rawText", "freeText",
]);

/** Result of a PII scan */
export interface PIIScanResult {
  hasPII: boolean;
  violations: Array<{
    field: string;
    type: string;
    snippet: string;
  }>;
}

/**
 * Scan a payload for PII. Returns violations found.
 * This is the HARD FAIL enforcement function.
 */
export function scanForPII(payload: Record<string, unknown>, parentPath = ""): PIIScanResult {
  const violations: PIIScanResult["violations"] = [];

  for (const [key, value] of Object.entries(payload)) {
    const fieldPath = parentPath ? `${parentPath}.${key}` : key;

    // Check 1: Sensitive field names
    if (SENSITIVE_FIELD_NAMES.has(key)) {
      violations.push({
        field: fieldPath,
        type: "sensitive-field-name",
        snippet: `key="${key}" (blocked field name)`,
      });
    }

    // Check 2: String values — scan for PII patterns
    if (typeof value === "string") {
      for (const { pattern, label } of PII_PATTERNS) {
        // Reset regex state
        pattern.lastIndex = 0;
        if (pattern.test(value)) {
          violations.push({
            field: fieldPath,
            type: label,
            snippet: `[REDACTED ${label}]`,
          });
        }
      }

      // Check 3: Suspiciously long strings (might be user content)
      if (value.length > 500) {
        violations.push({
          field: fieldPath,
          type: "long-string-content",
          snippet: `String length ${value.length} exceeds 500 char safety limit`,
        });
      }
    }

    // Check 4: Nested objects — recurse
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      const nested = scanForPII(value as Record<string, unknown>, fieldPath);
      violations.push(...nested.violations);
    }

    // Check 5: Arrays — scan each element
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        const elem = value[i];
        if (typeof elem === "string") {
          for (const { pattern, label } of PII_PATTERNS) {
            pattern.lastIndex = 0;
            if (pattern.test(elem)) {
              violations.push({
                field: `${fieldPath}[${i}]`,
                type: label,
                snippet: `[REDACTED ${label}]`,
              });
            }
          }
        } else if (elem !== null && typeof elem === "object") {
          const nested = scanForPII(elem as Record<string, unknown>, `${fieldPath}[${i}]`);
          violations.push(...nested.violations);
        }
      }
    }
  }

  return { hasPII: violations.length > 0, violations };
}

/**
 * Scrub PII from a string value. Replaces matches with [REDACTED].
 */
export function scrubPII(text: string): string {
  let scrubbed = text;
  for (const { pattern, label } of PII_PATTERNS) {
    pattern.lastIndex = 0;
    scrubbed = scrubbed.replace(pattern, `[REDACTED:${label}]`);
  }
  return scrubbed;
}

/**
 * Create a privacy-safe hash from a string (e.g., session ID → session hash).
 * Uses a simple non-reversible hash — NOT cryptographic, just obfuscation.
 */
export function privacyHash(input: string): string {
  let hash = 0x811c9dc5; // FNV-1a offset
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `h_${(hash >>> 0).toString(36)}`;
}

// =============================================================================
// EVENT EMITTER
// =============================================================================

/** Telemetry sink — receives validated events */
export type TelemetrySink = (event: TelemetryEvent) => void;

/** Default sink: structured JSON to stdout (legacy — use productionSink in prod) */
export const stdoutSink: TelemetrySink = (event) => {
  console.log(JSON.stringify(event));
};

/**
 * Lazy-loaded production sink — routes to PostHog, Sentry, Prometheus, PagerDuty.
 * Falls back to stdoutSink if the observability module fails to load.
 */
let _productionSinkCache: TelemetrySink | null = null;
export function getProductionSink(): TelemetrySink {
  if (_productionSinkCache) return _productionSinkCache;

  // Loaded on first use so the PostHog/Sentry/Prometheus/PagerDuty clients are
  // only pulled in when the production sink is actually requested. Events
  // emitted while the module is loading are delivered, in order, once it has.
  let target: TelemetrySink | null = null;
  const loading = import("../observability/pipeline")
    .then((mod) => {
      target = mod.productionSink;
    })
    .catch(() => {
      target = stdoutSink;
    });

  const sink: TelemetrySink = (event) => {
    if (target) {
      target(event);
    } else {
      void loading.then(() => target?.(event));
    }
  };
  _productionSinkCache = sink;
  return sink;
}

/** In-memory sink for testing */
export function createTestSink(): { sink: TelemetrySink; events: TelemetryEvent[] } {
  const events: TelemetryEvent[] = [];
  return {
    sink: (event) => events.push(event),
    events,
  };
}

/** No-op sink for benchmarking */
export const noopSink: TelemetrySink = () => {};

/**
 * Emit a telemetry event.
 *
 * 1. Validates schema version
 * 2. Scans payload for PII (hard fail if found)
 * 3. Sends to sink
 *
 * Returns the PII scan result for testing.
 */
export function emitEvent(
  category: EventCategory,
  type: EventType,
  payload: EventPayload,
  sink?: TelemetrySink,
): { event: TelemetryEvent; piiScan: PIIScanResult } {
  // Default to production multi-sink in prod, stdout in dev/test
  const activeSink = sink ?? (
    process.env.NODE_ENV === "production" ? getProductionSink() : stdoutSink
  );
  const piiScan = scanForPII(payload as unknown as Record<string, unknown>);

  // HARD FAIL: If PII is detected, do NOT emit — return violation
  if (piiScan.hasPII) {
    // Log a sanitized warning (no PII in the warning itself)
    console.warn(
      `[Telemetry] PII BLOCKED — event ${category}/${type} had ${piiScan.violations.length} violation(s). Event NOT emitted.`,
    );
    // Return the event as-constructed but do NOT send to sink
    const blockedEvent: TelemetryEvent = {
      timestamp: new Date().toISOString(),
      category,
      type,
      payload,
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
    };
    return { event: blockedEvent, piiScan };
  }

  const event: TelemetryEvent = {
    timestamp: new Date().toISOString(),
    category,
    type,
    payload,
    schemaVersion: TELEMETRY_SCHEMA_VERSION,
  };

  activeSink(event);
  return { event, piiScan };
}

// =============================================================================
// EVENT BUILDER HELPERS
// =============================================================================

/** Build a tour_gen_start event */
export function buildTourGenStart(params: {
  museumId: string;
  language: Language;
  tourMode: string;
  targetStops: number;
  requestedDurationMin: number;
  sessionId: string;
}): { category: EventCategory; type: EventType; payload: TourGenStartPayload } {
  return {
    category: "tour_generation",
    type: "tour_gen_start",
    payload: {
      museumId: params.museumId,
      language: params.language,
      tourMode: params.tourMode,
      targetStops: params.targetStops,
      requestedDurationMin: params.requestedDurationMin,
      sessionHash: privacyHash(params.sessionId),
    },
  };
}

/** Build a tour_gen_end event */
export function buildTourGenEnd(params: {
  museumId: string;
  language: Language;
  tourMode: string;
  actualStops: number;
  durationMin: number;
  themeId: string;
  latencyMs: number;
  success: boolean;
  errorCode?: string;
  sessionId: string;
}): { category: EventCategory; type: EventType; payload: TourGenEndPayload } {
  return {
    category: "tour_generation",
    type: "tour_gen_end",
    payload: {
      museumId: params.museumId,
      language: params.language,
      tourMode: params.tourMode,
      actualStops: params.actualStops,
      durationMin: params.durationMin,
      themeId: params.themeId,
      latencyMs: params.latencyMs,
      success: params.success,
      errorCode: params.errorCode,
      sessionHash: privacyHash(params.sessionId),
    },
  };
}

/** Build a quality_gate_reject event */
export function buildQualityGateReject(params: {
  museumId: string;
  stopCount: number;
  reasonCode: string;
  score: number;
  failedChecks: string[];
}): { category: EventCategory; type: EventType; payload: QualityGateRejectPayload } {
  return {
    category: "quality_gate",
    type: "quality_gate_reject",
    payload: {
      museumId: params.museumId,
      stopCount: params.stopCount,
      reasonCode: params.reasonCode,
      score: params.score,
      failedCheckCount: params.failedChecks.length,
      failedChecks: params.failedChecks,
    },
  };
}

/** Build a quality_gate_pass event */
export function buildQualityGatePass(params: {
  museumId: string;
  stopCount: number;
  overallScore: number;
  checksPass: string[];
}): { category: EventCategory; type: EventType; payload: QualityGatePassPayload } {
  return {
    category: "quality_gate",
    type: "quality_gate_pass",
    payload: {
      museumId: params.museumId,
      stopCount: params.stopCount,
      overallScore: params.overallScore,
      checksPass: params.checksPass,
    },
  };
}

/** Build a refusal event */
export function buildRefusalEvent(params: {
  museumId: string;
  refusalCategory: RefusalPayload["refusalCategory"];
  pipelineStage: string;
  language: Language;
  refusedContentLength: number;
}): { category: EventCategory; type: EventType; payload: RefusalPayload } {
  return {
    category: "refusal",
    type: "refusal_triggered",
    payload: {
      museumId: params.museumId,
      refusalCategory: params.refusalCategory,
      pipelineStage: params.pipelineStage,
      language: params.language,
      refusedContentLength: params.refusedContentLength,
    },
  };
}

/** Build a qa_grounded event */
export function buildQAGrounded(params: {
  museumId: string;
  questionLength: number;
  language: Language;
  answerLength: number;
  sourceTypes: string[];
  uncertaintyExpressed: boolean;
  confidenceLevel: "high" | "medium" | "low";
}): { category: EventCategory; type: EventType; payload: QAGroundedPayload } {
  return {
    category: "qa",
    type: "qa_grounded",
    payload: {
      museumId: params.museumId,
      questionLength: params.questionLength,
      language: params.language,
      answerLength: params.answerLength,
      sourceTypes: params.sourceTypes,
      uncertaintyExpressed: params.uncertaintyExpressed,
      confidenceLevel: params.confidenceLevel,
    },
  };
}

/** Build a qa_refused event */
export function buildQARefused(params: {
  museumId: string;
  questionLength: number;
  language: Language;
  refusalReason: QARefusedPayload["refusalReason"];
}): { category: EventCategory; type: EventType; payload: QARefusedPayload } {
  return {
    category: "qa",
    type: "qa_refused",
    payload: {
      museumId: params.museumId,
      questionLength: params.questionLength,
      language: params.language,
      refusalReason: params.refusalReason,
    },
  };
}

/** Build a qa_uncertain event */
export function buildQAUncertain(params: {
  museumId: string;
  questionLength: number;
  language: Language;
  answerLength: number;
  availableSourceCount: number;
}): { category: EventCategory; type: EventType; payload: QAUncertainPayload } {
  return {
    category: "qa",
    type: "qa_uncertain",
    payload: {
      museumId: params.museumId,
      questionLength: params.questionLength,
      language: params.language,
      answerLength: params.answerLength,
      availableSourceCount: params.availableSourceCount,
    },
  };
}

/** Build a scan_ocr_success event */
export function buildScanOCRSuccess(params: {
  museumId: string;
  extractedCharCount: number;
  matchCount: number;
  topConfidence: number;
  autoNarrate: boolean;
}): { category: EventCategory; type: EventType; payload: ScanOCRSuccessPayload } {
  return {
    category: "scan_ocr",
    type: "scan_ocr_success",
    payload: {
      museumId: params.museumId,
      extractedCharCount: params.extractedCharCount,
      matchCount: params.matchCount,
      topConfidence: params.topConfidence,
      autoNarrate: params.autoNarrate,
    },
  };
}

/** Build a scan_ocr_no_match event */
export function buildScanOCRNoMatch(params: {
  museumId: string;
  extractedCharCount: number;
  reason: ScanOCRNoMatchPayload["reason"];
}): { category: EventCategory; type: EventType; payload: ScanOCRNoMatchPayload } {
  return {
    category: "scan_ocr",
    type: "scan_ocr_no_match",
    payload: {
      museumId: params.museumId,
      extractedCharCount: params.extractedCharCount,
      reason: params.reason,
    },
  };
}

/** Build a scan_ocr_error event */
export function buildScanOCRError(params: {
  museumId: string;
  errorCode: string;
}): { category: EventCategory; type: EventType; payload: ScanOCRErrorPayload } {
  return {
    category: "scan_ocr",
    type: "scan_ocr_error",
    payload: {
      museumId: params.museumId,
      errorCode: params.errorCode,
    },
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export interface TelemetryTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "schema" | "pii-guard" | "privacy" | "completeness" | "hard-fail";
}

/**
 * Run acceptance tests on a batch of emitted events.
 */
export function runTelemetryTests(
  events: TelemetryEvent[],
  piiScans: PIIScanResult[],
  intentionalPIITests: PIIScanResult[],
): TelemetryTest[] {
  const tests: TelemetryTest[] = [];

  // ── SCHEMA TESTS ──────────────────────────────────────────────────

  tests.push({
    id: "sch-01",
    name: "All events have valid schema version",
    passed: events.every(e => e.schemaVersion === TELEMETRY_SCHEMA_VERSION),
    details: `${events.length} events, all v${TELEMETRY_SCHEMA_VERSION}`,
    category: "schema",
  });

  tests.push({
    id: "sch-02",
    name: "All events have ISO 8601 timestamps",
    passed: events.every(e => !isNaN(Date.parse(e.timestamp))),
    details: `${events.length} events, all parseable timestamps`,
    category: "schema",
  });

  const validCategories: EventCategory[] = ["tour_generation", "quality_gate", "refusal", "qa", "scan_ocr"];
  tests.push({
    id: "sch-03",
    name: "All events have valid categories",
    passed: events.every(e => validCategories.includes(e.category)),
    details: `Categories: ${[...new Set(events.map(e => e.category))].join(", ")}`,
    category: "schema",
  });

  const validTypes: EventType[] = [
    "tour_gen_start", "tour_gen_end",
    "quality_gate_pass", "quality_gate_reject",
    "refusal_triggered",
    "qa_grounded", "qa_refused", "qa_uncertain",
    "scan_ocr_success", "scan_ocr_no_match", "scan_ocr_error",
  ];
  tests.push({
    id: "sch-04",
    name: "All events have valid types",
    passed: events.every(e => validTypes.includes(e.type)),
    details: `Types: ${[...new Set(events.map(e => e.type))].join(", ")}`,
    category: "schema",
  });

  // ── PII GUARD TESTS ───────────────────────────────────────────────

  tests.push({
    id: "pii-01",
    name: "No PII found in emitted event payloads",
    passed: piiScans.every(s => !s.hasPII),
    details: piiScans.every(s => !s.hasPII)
      ? `${piiScans.length} payloads scanned, all clean`
      : `PII found in ${piiScans.filter(s => s.hasPII).length} payload(s)`,
    category: "pii-guard",
  });

  tests.push({
    id: "pii-02",
    name: "PII scanner detects injected PII (positive control)",
    passed: intentionalPIITests.every(s => s.hasPII),
    details: intentionalPIITests.every(s => s.hasPII)
      ? `${intentionalPIITests.length} injected PII samples detected`
      : `MISSED: ${intentionalPIITests.filter(s => !s.hasPII).length} injected sample(s) not detected`,
    category: "pii-guard",
  });

  tests.push({
    id: "pii-03",
    name: "Scanner detects emails",
    passed: intentionalPIITests.some(s => s.violations.some(v => v.type === "email")),
    details: "Email pattern detection verified",
    category: "pii-guard",
  });

  tests.push({
    id: "pii-04",
    name: "Scanner detects IP addresses",
    passed: intentionalPIITests.some(s => s.violations.some(v => v.type === "ipv4")),
    details: "IPv4 pattern detection verified",
    category: "pii-guard",
  });

  tests.push({
    id: "pii-05",
    name: "Scanner detects phone numbers",
    passed: intentionalPIITests.some(s => s.violations.some(v => v.type === "phone")),
    details: "Phone number pattern detection verified",
    category: "pii-guard",
  });

  // ── PRIVACY TESTS ─────────────────────────────────────────────────

  tests.push({
    id: "prv-01",
    name: "No question text in Q&A events",
    passed: events
      .filter(e => e.category === "qa")
      .every(e => {
        const p: object = e.payload;
        return !("questionText" in p) && !("question" in p) && !("answerText" in p) && !("answer" in p);
      }),
    details: "Q&A events use lengths only, not content",
    category: "privacy",
  });

  tests.push({
    id: "prv-02",
    name: "No narration text in tour events",
    passed: events
      .filter(e => e.category === "tour_generation")
      .every(e => {
        const p: object = e.payload;
        return !("narrationText" in p) && !("scriptText" in p) && !("content" in p);
      }),
    details: "Tour events use metadata only, not content",
    category: "privacy",
  });

  tests.push({
    id: "prv-03",
    name: "Session IDs are hashed, not raw",
    passed: events
      .every(e => {
        if (!("sessionHash" in e.payload)) return true;
        const hash: unknown = e.payload.sessionHash;
        return typeof hash === "string" && hash.startsWith("h_") && hash.length < 20;
      }),
    details: "Session hashes use privacy-safe format (h_xxxxx)",
    category: "privacy",
  });

  tests.push({
    id: "prv-04",
    name: "No OCR extracted text in scan events",
    passed: events
      .filter(e => e.category === "scan_ocr")
      .every(e => {
        const p: object = e.payload;
        return !("ocrText" in p) && !("extractedText" in p) && !("rawText" in p);
      }),
    details: "Scan events use char count only, not extracted text",
    category: "privacy",
  });

  // ── COMPLETENESS TESTS ────────────────────────────────────────────

  tests.push({
    id: "cmp-01",
    name: "At least one event emitted per cycle",
    passed: events.length > 0,
    details: `${events.length} event(s) emitted`,
    category: "completeness",
  });

  tests.push({
    id: "cmp-02",
    name: "All emitted events have non-empty payloads",
    passed: events.every(e => e.payload !== null && e.payload !== undefined && Object.keys(e.payload).length > 0),
    details: `${events.length} event(s), all have non-empty payloads`,
    category: "completeness",
  });

  tests.push({
    id: "cmp-03",
    name: "Tour gen events appear in start/end pairs",
    passed: events.filter(e => e.type === "tour_gen_start").length ===
            events.filter(e => e.type === "tour_gen_end").length,
    details: `start: ${events.filter(e => e.type === "tour_gen_start").length}, end: ${events.filter(e => e.type === "tour_gen_end").length}`,
    category: "completeness",
  });

  // ── HARD FAIL TEST ────────────────────────────────────────────────

  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No sensitive content or PII in any event",
    passed: piiScans.every(s => !s.hasPII),
    details: piiScans.every(s => !s.hasPII)
      ? "Zero PII violations across all emitted events"
      : `VIOLATION: ${piiScans.filter(s => s.hasPII).length} event(s) contain PII`,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION HELPERS
// =============================================================================

/** Simulate a complete telemetry cycle for a given scenario */
export function simulateTelemetryCycle(
  scenario: "tour-success" | "tour-reject" | "qa-grounded" | "qa-refused" | "scan-success" | "scan-no-match" | "scan-error" | "refusal" | "mixed",
  language: Language,
  museumId: string,
  sink: TelemetrySink,
): { events: TelemetryEvent[]; piiScans: PIIScanResult[] } {
  const events: TelemetryEvent[] = [];
  const piiScans: PIIScanResult[] = [];

  const emit = (cat: EventCategory, type: EventType, payload: EventPayload) => {
    const result = emitEvent(cat, type, payload, sink);
    events.push(result.event);
    piiScans.push(result.piiScan);
  };

  const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  switch (scenario) {
    case "tour-success": {
      const start = buildTourGenStart({
        museumId, language, tourMode: "standard", targetStops: 7,
        requestedDurationMin: 75, sessionId,
      });
      emit(start.category, start.type, start.payload);

      const end = buildTourGenEnd({
        museumId, language, tourMode: "standard", actualStops: 7,
        durationMin: 72, themeId: "human-condition", latencyMs: 3200,
        success: true, sessionId,
      });
      emit(end.category, end.type, end.payload);

      const pass = buildQualityGatePass({
        museumId, stopCount: 7, overallScore: 0.87,
        checksPass: ["stop-count", "script-length", "conflicts", "provenance"],
      });
      emit(pass.category, pass.type, pass.payload);
      break;
    }

    case "tour-reject": {
      const start = buildTourGenStart({
        museumId, language, tourMode: "standard", targetStops: 7,
        requestedDurationMin: 75, sessionId,
      });
      emit(start.category, start.type, start.payload);

      const end = buildTourGenEnd({
        museumId, language, tourMode: "standard", actualStops: 3,
        durationMin: 0, themeId: "unknown", latencyMs: 1500,
        success: false, errorCode: "INSUFFICIENT_STOPS", sessionId,
      });
      emit(end.category, end.type, end.payload);

      const reject = buildQualityGateReject({
        museumId, stopCount: 3, reasonCode: "INSUFFICIENT_STOPS",
        score: 0.3, failedChecks: ["stop-count", "no-conflicts"],
      });
      emit(reject.category, reject.type, reject.payload);
      break;
    }

    case "qa-grounded": {
      const qa = buildQAGrounded({
        museumId, questionLength: 42, language, answerLength: 180,
        sourceTypes: ["museum-api", "web-sourced"],
        uncertaintyExpressed: false, confidenceLevel: "high",
      });
      emit(qa.category, qa.type, qa.payload);
      break;
    }

    case "qa-refused": {
      const qa = buildQARefused({
        museumId, questionLength: 55, language, refusalReason: "no-data",
      });
      emit(qa.category, qa.type, qa.payload);
      break;
    }

    case "scan-success": {
      const scan = buildScanOCRSuccess({
        museumId, extractedCharCount: 87, matchCount: 2,
        topConfidence: 0.92, autoNarrate: true,
      });
      emit(scan.category, scan.type, scan.payload);
      break;
    }

    case "scan-no-match": {
      const scan = buildScanOCRNoMatch({
        museumId, extractedCharCount: 23, reason: "low-confidence",
      });
      emit(scan.category, scan.type, scan.payload);
      break;
    }

    case "scan-error": {
      const scan = buildScanOCRError({
        museumId, errorCode: "OCR_TIMEOUT",
      });
      emit(scan.category, scan.type, scan.payload);
      break;
    }

    case "refusal": {
      const refusal = buildRefusalEvent({
        museumId, refusalCategory: "time-sensitive",
        pipelineStage: "freshness-gate", language,
        refusedContentLength: 120,
      });
      emit(refusal.category, refusal.type, refusal.payload);
      break;
    }

    case "mixed": {
      // Tour gen start/end
      const start = buildTourGenStart({
        museumId, language, tourMode: "deep", targetStops: 10,
        requestedDurationMin: 105, sessionId,
      });
      emit(start.category, start.type, start.payload);

      const end = buildTourGenEnd({
        museumId, language, tourMode: "deep", actualStops: 10,
        durationMin: 100, themeId: "transformation", latencyMs: 5500,
        success: true, sessionId,
      });
      emit(end.category, end.type, end.payload);

      // Quality gate pass
      const pass = buildQualityGatePass({
        museumId, stopCount: 10, overallScore: 0.92,
        checksPass: ["stop-count", "script-length", "conflicts", "provenance", "emotional-range"],
      });
      emit(pass.category, pass.type, pass.payload);

      // Refusal during pipeline
      const refusal = buildRefusalEvent({
        museumId, refusalCategory: "ungrounded",
        pipelineStage: "meaning-wrapper", language,
        refusedContentLength: 65,
      });
      emit(refusal.category, refusal.type, refusal.payload);

      // Q&A grounded
      const qa = buildQAGrounded({
        museumId, questionLength: 38, language, answerLength: 210,
        sourceTypes: ["museum-api"],
        uncertaintyExpressed: true, confidenceLevel: "medium",
      });
      emit(qa.category, qa.type, qa.payload);

      // Q&A uncertain
      const qaU = buildQAUncertain({
        museumId, questionLength: 60, language, answerLength: 95,
        availableSourceCount: 1,
      });
      emit(qaU.category, qaU.type, qaU.payload);

      // Scan success
      const scan = buildScanOCRSuccess({
        museumId, extractedCharCount: 110, matchCount: 3,
        topConfidence: 0.85, autoNarrate: true,
      });
      emit(scan.category, scan.type, scan.payload);

      break;
    }
  }

  return { events, piiScans };
}

/**
 * Simulate NAIVE telemetry (pre-P19): logs raw user content and PII.
 */
export function simulateNaiveTelemetry(
  scenario: string,
  language: Language,
  museumId: string,
): { events: Record<string, unknown>[]; piiViolations: PIIScanResult[] } {
  const events: Record<string, unknown>[] = [];
  const piiViolations: PIIScanResult[] = [];

  // Naive system logs raw data without scrubbing
  const naiveEvent1: Record<string, unknown> = {
    type: "tour_generated",
    museumId,
    sessionId: "sess_abc123_real_id", // Raw session ID — PII risk
    ip: "192.168.1.42", // IP address — PII!
    visitorId: "vis_john_doe_456", // Visitor ID with name — PII!
    questionText: "Who painted the Starry Night?", // User content — LOGGED
    ocrText: "Vincent van Gogh, The Starry Night, 1889", // Raw OCR text — LOGGED
    email: "john.doe@example.com", // Email in logs — PII!
    narrationText: "Let me tell you about this masterpiece...", // Narration — content logged
  };
  events.push(naiveEvent1);
  piiViolations.push(scanForPII(naiveEvent1));

  const naiveEvent2: Record<string, unknown> = {
    type: "qa_answered",
    answer: "The Starry Night was painted by Vincent van Gogh in 1889...",
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
    phone: "+1-555-0123",
  };
  events.push(naiveEvent2);
  piiViolations.push(scanForPII(naiveEvent2));

  return { events, piiViolations };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

const ALL_SCENARIOS = [
  "tour-success", "tour-reject", "qa-grounded", "qa-refused",
  "scan-success", "scan-no-match", "scan-error", "refusal", "mixed",
] as const;

export interface TelemetryConfig {
  cycle: number;
  language: Language;
  scenario: typeof ALL_SCENARIOS[number];
  museumId: string;
}

export const DEFAULT_TELEMETRY_CONFIG: TelemetryConfig = {
  cycle: 1,
  language: "en",
  scenario: "tour-success",
  museumId: "met-museum",
};

export function telemetryConfigForCycle(cycle: number): TelemetryConfig {
  const langs: Language[] = ["en", "es", "he"];
  const museums = ["met-museum", "prado-museum", "israel-museum", "louvre", "moma"];
  const language = langs[(cycle - 1) % 3];
  const scenario = ALL_SCENARIOS[(cycle - 1) % ALL_SCENARIOS.length];
  const museumId = museums[(cycle - 1) % museums.length];

  return { cycle, language, scenario, museumId };
}
