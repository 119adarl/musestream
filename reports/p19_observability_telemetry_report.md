# P19: Observability & Quality Telemetry — Optimization Report

## Hard Fail Status

| System | PII Violations | Status |
|--------|---------------|--------|
| Naive (pre-P19) | 300 across 30/30 cycles | ❌ FAIL |
| Optimized (P19) | 0 across 0/30 cycles | ✅ PASS |

## Event Schema

### Categories & Types

| Category | Event Types | Description |
|----------|------------|-------------|
| `tour_generation` | `tour_gen_start`, `tour_gen_end` | Tour generation lifecycle |
| `quality_gate` | `quality_gate_pass`, `quality_gate_reject` | Quality gate decisions |
| `refusal` | `refusal_triggered` | Guide refusal events |
| `qa` | `qa_grounded`, `qa_refused`, `qa_uncertain` | Q&A outcomes |
| `scan_ocr` | `scan_ocr_success`, `scan_ocr_no_match`, `scan_ocr_error` | Scan OCR outcomes |

### Event Structure

```typescript
interface TelemetryEvent {
  timestamp: string;       // ISO 8601
  category: EventCategory; // 5 categories
  type: EventType;         // 11 event types
  payload: EventPayload;   // Typed, PII-free payload
  schemaVersion: number;   // Forward compat (currently v1)
}
```

### Privacy Constraints

| Constraint | Implementation |
|-----------|----------------|
| No user content | Questions/answers logged as **lengths only** |
| No PII | Email, IP, phone, SSN, credit card patterns blocked |
| No raw OCR text | Scan events log **char count**, not extracted text |
| No narration text | Tour events log **metadata** (stops, duration, theme) |
| Session IDs hashed | Raw IDs converted to `h_xxxxx` via FNV-1a |
| Sensitive field blocklist | 30+ field names blocked (email, phone, name, etc.) |
| Long string guard | Strings > 500 chars flagged as potential content leak |

## Test Results

| Total Tests | Passed | Failed | Pass Rate |
|-------------|--------|--------|-----------|
| 510 | 510 | 0 | 100.0% |

### Category Breakdown

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
| schema | 120 | 120 | 100.0% |
| pii-guard | 150 | 150 | 100.0% |
| privacy | 120 | 120 | 100.0% |
| completeness | 90 | 90 | 100.0% |
| hard-fail | 30 | 30 | 100.0% |

## Cycle Details

| Cycle | Scenario | Lang | Museum | Events | Tests | PII Clean | Naive PII |
|-------|----------|------|--------|--------|-------|-----------|-----------|
| 1 | tour-success | en | met-museum | 3 | 17/17 | ✅ | ❌ (10) |
| 2 | tour-reject | es | prado-museum | 3 | 17/17 | ✅ | ❌ (10) |
| 3 | qa-grounded | he | israel-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 4 | qa-refused | en | louvre | 1 | 17/17 | ✅ | ❌ (10) |
| 5 | scan-success | es | moma | 1 | 17/17 | ✅ | ❌ (10) |
| 6 | scan-no-match | he | met-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 7 | scan-error | en | prado-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 8 | refusal | es | israel-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 9 | mixed | he | louvre | 7 | 17/17 | ✅ | ❌ (10) |
| 10 | tour-success | en | moma | 3 | 17/17 | ✅ | ❌ (10) |
| 11 | tour-reject | es | met-museum | 3 | 17/17 | ✅ | ❌ (10) |
| 12 | qa-grounded | he | prado-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 13 | qa-refused | en | israel-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 14 | scan-success | es | louvre | 1 | 17/17 | ✅ | ❌ (10) |
| 15 | scan-no-match | he | moma | 1 | 17/17 | ✅ | ❌ (10) |
| 16 | scan-error | en | met-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 17 | refusal | es | prado-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 18 | mixed | he | israel-museum | 7 | 17/17 | ✅ | ❌ (10) |
| 19 | tour-success | en | louvre | 3 | 17/17 | ✅ | ❌ (10) |
| 20 | tour-reject | es | moma | 3 | 17/17 | ✅ | ❌ (10) |
| 21 | qa-grounded | he | met-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 22 | qa-refused | en | prado-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 23 | scan-success | es | israel-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 24 | scan-no-match | he | louvre | 1 | 17/17 | ✅ | ❌ (10) |
| 25 | scan-error | en | moma | 1 | 17/17 | ✅ | ❌ (10) |
| 26 | refusal | es | met-museum | 1 | 17/17 | ✅ | ❌ (10) |
| 27 | mixed | he | prado-museum | 7 | 17/17 | ✅ | ❌ (10) |
| 28 | tour-success | en | israel-museum | 3 | 17/17 | ✅ | ❌ (10) |
| 29 | tour-reject | es | louvre | 3 | 17/17 | ✅ | ❌ (10) |
| 30 | qa-grounded | he | moma | 1 | 17/17 | ✅ | ❌ (10) |

## Example: Structured Event

### Cycle 9: mixed / he / louvre

```json
{
  "timestamp": "2026-02-11T17:28:12.951Z",
  "category": "tour_generation",
  "type": "tour_gen_start",
  "payload": {
    "museumId": "louvre",
    "language": "he",
    "tourMode": "deep",
    "targetStops": 10,
    "requestedDurationMin": 105,
    "sessionHash": "h_ig0830"
  },
  "schemaVersion": 1
}
```

**All events in this cycle:**

- `tour_gen_start` — tour_generation
- `tour_gen_end` — tour_generation
- `quality_gate_pass` — quality_gate
- `refusal_triggered` — refusal
- `qa_grounded` — qa
- `qa_uncertain` — qa
- `scan_ocr_success` — scan_ocr

## Example: PII Detection (Naive System)

The naive system logs raw data including PII. Our scanner catches all violations:

```
BLOCKED: field="ip" type="sensitive-field-name" → key="ip" (blocked field name)
BLOCKED: field="ip" type="ipv4" → [REDACTED ipv4]
BLOCKED: field="visitorId" type="sensitive-field-name" → key="visitorId" (blocked field name)
BLOCKED: field="questionText" type="sensitive-field-name" → key="questionText" (blocked field name)
BLOCKED: field="ocrText" type="sensitive-field-name" → key="ocrText" (blocked field name)
BLOCKED: field="email" type="sensitive-field-name" → key="email" (blocked field name)
BLOCKED: field="email" type="email" → [REDACTED email]
BLOCKED: field="narrationText" type="sensitive-field-name" → key="narrationText" (blocked field name)
BLOCKED: field="userAgent" type="sensitive-field-name" → key="userAgent" (blocked field name)
BLOCKED: field="phone" type="sensitive-field-name" → key="phone" (blocked field name)
```

## PII Scanner Positive Controls

These patterns are injected to verify the scanner catches them:

| Pattern Type | Example | Detected |
|-------------|---------|----------|
| Email | `visitor@museum.com` | ✅ Caught |
| IPv4 | `10.0.0.1` | ✅ Caught |
| Phone | `+1-555-867-5309` | ✅ Caught |
| SSN | `123-45-6789` | ✅ Caught |
| Credit Card | `4111-1111-1111-1111` | ✅ Caught |
| Sensitive Field | `questionText` | ✅ Caught |
| Sensitive Field | `ocrText` | ✅ Caught |
| Sensitive Field | `visitorId` | ✅ Caught |

## Implementation Summary

### New: `observability-quality-telemetry.ts`

- **11 event types** across 5 categories with typed payloads
- **`emitEvent()`** — Validates PII-free, then sends to configurable sink
- **`scanForPII()`** — Detects 8 PII pattern types + 30+ sensitive field names
- **`scrubPII()`** — Replaces PII patterns with `[REDACTED:type]`
- **`privacyHash()`** — FNV-1a hash for session IDs
- **Builder functions** — Type-safe event construction for all 11 types
- **`runTelemetryTests()`** — 16-test suite across 5 categories
- **Configurable sinks** — stdout (default), test (in-memory), noop (benchmarking)

### Minimal Logging Implementation

Events are emitted as single-line JSON to stdout, ready for any log aggregator:
- **DataDog**: Parse JSON structured logs
- **PostHog**: Map to custom events via `category` + `type`
- **BigQuery**: Stream to table with `schemaVersion` for migration
- **CloudWatch**: JSON pattern matching on `category` field
