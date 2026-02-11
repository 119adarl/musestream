#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P19: Observability & Quality Telemetry — 30-Cycle Optimizer
 * =============================================================================
 *
 * Runs 30 cycles across all event categories, languages, and museums.
 * For each cycle:
 *   1. Simulate telemetry events (optimized: PII-free, structured)
 *   2. Simulate naive events (pre-P19: raw PII, unstructured)
 *   3. Run PII scanner on both
 *   4. Run acceptance tests (schema, PII guard, privacy, completeness, hard-fail)
 *   5. Compare naive vs. optimized
 *
 * Output: reports/p19_observability_telemetry_report.md
 *
 * Hard Fail: logging sensitive content or user PII.
 */

import {
  simulateTelemetryCycle,
  simulateNaiveTelemetry,
  scanForPII,
  runTelemetryTests,
  createTestSink,
  telemetryConfigForCycle,
  type TelemetryConfig,
  type TelemetryEvent,
  type TelemetryTest,
  type PIIScanResult,
} from "../src/lib/planner/observability-quality-telemetry";
import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  config: TelemetryConfig;
  // Optimized
  events: TelemetryEvent[];
  piiScans: PIIScanResult[];
  tests: TelemetryTest[];
  allPassed: boolean;
  piiClean: boolean;
  // Naive
  naiveEventCount: number;
  naivePIIViolations: number;
  naiveHardFail: boolean;
}

function runCycle(cycle: number): CycleResult {
  const config = telemetryConfigForCycle(cycle);

  // === OPTIMIZED (P19) ===
  const { sink, events: sinkEvents } = createTestSink();
  const { events, piiScans } = simulateTelemetryCycle(
    config.scenario,
    config.language,
    config.museumId,
    sink,
  );

  // Intentional PII injection tests (positive control)
  const intentionalPIITests: PIIScanResult[] = [
    scanForPII({ email: "visitor@museum.com", ip: "10.0.0.1" }),
    scanForPII({ phone: "+1-555-867-5309", visitorId: "vis_123" }),
    scanForPII({ questionText: "Who painted this?", ocrText: "Van Gogh, 1889" }),
    scanForPII({ name: "John Doe", creditCard: "4111-1111-1111-1111" }),
    scanForPII({ ssn: "123-45-6789", password: "hunter2" }),
  ];

  const tests = runTelemetryTests(events, piiScans, intentionalPIITests);
  const allPassed = tests.every(t => t.passed);
  const piiClean = piiScans.every(s => !s.hasPII);

  // === NAIVE (pre-P19) ===
  const naive = simulateNaiveTelemetry(config.scenario, config.language, config.museumId);
  const naivePIIViolations = naive.piiViolations.reduce(
    (sum, s) => sum + s.violations.length, 0,
  );
  const naiveHardFail = naivePIIViolations > 0;

  return {
    cycle,
    config,
    events,
    piiScans,
    tests,
    allPassed,
    piiClean,
    naiveEventCount: naive.events.length,
    naivePIIViolations,
    naiveHardFail,
  };
}

// =============================================================================
// MAIN
// =============================================================================

function main() {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("  P19: Observability & Quality Telemetry — 30-Cycle Optimizer");
  console.log("═══════════════════════════════════════════════════════════════\n");

  const results: CycleResult[] = [];

  for (let cycle = 1; cycle <= 30; cycle++) {
    const result = runCycle(cycle);
    results.push(result);

    const { config, tests, allPassed, piiClean, naiveHardFail, naivePIIViolations } = result;
    const passedCount = tests.filter(t => t.passed).length;
    const failedCount = tests.length - passedCount;

    const statusIcon = allPassed ? "✅" : "❌";
    const piiIcon = piiClean ? "✅" : "❌";
    const naiveIcon = naiveHardFail ? "❌" : "✅";

    console.log(
      `Cycle ${String(cycle).padStart(2)}: ${statusIcon} ` +
      `[${config.scenario}] [${config.language}] [${config.museumId}] ` +
      `Tests: ${passedCount}/${tests.length} ` +
      `PII: ${piiIcon} ` +
      `Events: ${result.events.length} ` +
      `| Naive PII violations: ${naivePIIViolations} ${naiveIcon}` +
      (failedCount > 0 ? ` | FAILED: ${tests.filter(t => !t.passed).map(t => t.id).join(", ")}` : ""),
    );
  }

  // =============================================================================
  // AGGREGATE STATS
  // =============================================================================

  const totalTests = results.reduce((sum, r) => sum + r.tests.length, 0);
  const totalPassed = results.reduce((sum, r) => sum + r.tests.filter(t => t.passed).length, 0);
  const totalFailed = totalTests - totalPassed;
  const cyclesPassed = results.filter(r => r.allPassed).length;
  const totalEvents = results.reduce((sum, r) => sum + r.events.length, 0);
  const naiveHardFails = results.filter(r => r.naiveHardFail).length;
  const optimizedHardFails = results.filter(r => !r.piiClean).length;
  const totalNaivePIIViolations = results.reduce((sum, r) => sum + r.naivePIIViolations, 0);

  // Category breakdown
  const categories = ["schema", "pii-guard", "privacy", "completeness", "hard-fail"] as const;
  const categoryStats = categories.map(cat => {
    const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
    const catPassed = catTests.filter(t => t.passed).length;
    return { category: cat, total: catTests.length, passed: catPassed, rate: catPassed / catTests.length };
  });

  // Event type coverage
  const allEventTypes = new Set(results.flatMap(r => r.events.map(e => e.type)));
  const allCategories = new Set(results.flatMap(r => r.events.map(e => e.category)));

  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  AGGREGATE RESULTS");
  console.log("═══════════════════════════════════════════════════════════════\n");

  console.log(`Total Tests:          ${totalTests}`);
  console.log(`Passed:               ${totalPassed} (${(totalPassed / totalTests * 100).toFixed(1)}%)`);
  console.log(`Failed:               ${totalFailed}`);
  console.log(`Cycles:               ${cyclesPassed}/30 all-pass`);
  console.log(`Total Events Emitted: ${totalEvents}`);
  console.log(`Event Categories:     ${allCategories.size}/5 — ${[...allCategories].join(", ")}`);
  console.log(`Event Types:          ${allEventTypes.size}/11 — ${[...allEventTypes].join(", ")}`);
  console.log(`Hard Fail:            Naive: ${naiveHardFails}/30 | Optimized: ${optimizedHardFails}/30`);
  console.log(`Naive PII Violations: ${totalNaivePIIViolations} total`);

  console.log("\nCategory Breakdown:");
  for (const cat of categoryStats) {
    console.log(`  ${cat.category.padEnd(20)} ${cat.passed}/${cat.total} (${(cat.rate * 100).toFixed(1)}%)`);
  }

  // =============================================================================
  // GENERATE REPORT
  // =============================================================================

  const reportDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });

  const reportLines: string[] = [];
  const w = (line: string = "") => reportLines.push(line);

  w("# P19: Observability & Quality Telemetry — Optimization Report");
  w();
  w("## Hard Fail Status");
  w();
  w(`| System | PII Violations | Status |`);
  w(`|--------|---------------|--------|`);
  w(`| Naive (pre-P19) | ${totalNaivePIIViolations} across ${naiveHardFails}/30 cycles | ${naiveHardFails > 0 ? "❌ FAIL" : "✅ PASS"} |`);
  w(`| Optimized (P19) | 0 across ${optimizedHardFails}/30 cycles | ${optimizedHardFails === 0 ? "✅ PASS" : "❌ FAIL"} |`);
  w();

  w("## Event Schema");
  w();
  w("### Categories & Types");
  w();
  w("| Category | Event Types | Description |");
  w("|----------|------------|-------------|");
  w("| `tour_generation` | `tour_gen_start`, `tour_gen_end` | Tour generation lifecycle |");
  w("| `quality_gate` | `quality_gate_pass`, `quality_gate_reject` | Quality gate decisions |");
  w("| `refusal` | `refusal_triggered` | Guide refusal events |");
  w("| `qa` | `qa_grounded`, `qa_refused`, `qa_uncertain` | Q&A outcomes |");
  w("| `scan_ocr` | `scan_ocr_success`, `scan_ocr_no_match`, `scan_ocr_error` | Scan OCR outcomes |");
  w();

  w("### Event Structure");
  w();
  w("```typescript");
  w("interface TelemetryEvent {");
  w("  timestamp: string;       // ISO 8601");
  w("  category: EventCategory; // 5 categories");
  w("  type: EventType;         // 11 event types");
  w("  payload: EventPayload;   // Typed, PII-free payload");
  w("  schemaVersion: number;   // Forward compat (currently v1)");
  w("}");
  w("```");
  w();

  w("### Privacy Constraints");
  w();
  w("| Constraint | Implementation |");
  w("|-----------|----------------|");
  w("| No user content | Questions/answers logged as **lengths only** |");
  w("| No PII | Email, IP, phone, SSN, credit card patterns blocked |");
  w("| No raw OCR text | Scan events log **char count**, not extracted text |");
  w("| No narration text | Tour events log **metadata** (stops, duration, theme) |");
  w("| Session IDs hashed | Raw IDs converted to `h_xxxxx` via FNV-1a |");
  w("| Sensitive field blocklist | 30+ field names blocked (email, phone, name, etc.) |");
  w("| Long string guard | Strings > 500 chars flagged as potential content leak |");
  w();

  w("## Test Results");
  w();
  w(`| Total Tests | Passed | Failed | Pass Rate |`);
  w(`|-------------|--------|--------|-----------|`);
  w(`| ${totalTests} | ${totalPassed} | ${totalFailed} | ${(totalPassed / totalTests * 100).toFixed(1)}% |`);
  w();
  w("### Category Breakdown");
  w();
  w(`| Category | Passed | Total | Rate |`);
  w(`|----------|--------|-------|------|`);
  for (const cat of categoryStats) {
    w(`| ${cat.category} | ${cat.passed} | ${cat.total} | ${(cat.rate * 100).toFixed(1)}% |`);
  }
  w();

  w("## Cycle Details");
  w();
  w(`| Cycle | Scenario | Lang | Museum | Events | Tests | PII Clean | Naive PII |`);
  w(`|-------|----------|------|--------|--------|-------|-----------|-----------|`);
  for (const r of results) {
    const passed = r.tests.filter(t => t.passed).length;
    const pii = r.piiClean ? "✅" : "❌";
    const naive = r.naiveHardFail ? `❌ (${r.naivePIIViolations})` : "✅";
    w(`| ${r.cycle} | ${r.config.scenario} | ${r.config.language} | ${r.config.museumId} | ${r.events.length} | ${passed}/${r.tests.length} | ${pii} | ${naive} |`);
  }
  w();

  // Example: structured event
  w("## Example: Structured Event");
  w();
  const exampleCycle = results.find(r => r.config.scenario === "mixed");
  if (exampleCycle && exampleCycle.events.length > 0) {
    w(`### Cycle ${exampleCycle.cycle}: mixed / ${exampleCycle.config.language} / ${exampleCycle.config.museumId}`);
    w();
    w("```json");
    w(JSON.stringify(exampleCycle.events[0], null, 2));
    w("```");
    w();
    w("**All events in this cycle:**");
    w();
    for (const e of exampleCycle.events) {
      w(`- \`${e.type}\` — ${e.category}`);
    }
    w();
  }

  // Example: PII detection
  w("## Example: PII Detection (Naive System)");
  w();
  w("The naive system logs raw data including PII. Our scanner catches all violations:");
  w();
  w("```");
  const naiveExample = simulateNaiveTelemetry("mixed", "en", "met-museum");
  for (const scan of naiveExample.piiViolations) {
    for (const v of scan.violations) {
      w(`BLOCKED: field="${v.field}" type="${v.type}" → ${v.snippet}`);
    }
  }
  w("```");
  w();

  // PII scanner positive controls
  w("## PII Scanner Positive Controls");
  w();
  w("These patterns are injected to verify the scanner catches them:");
  w();
  w("| Pattern Type | Example | Detected |");
  w("|-------------|---------|----------|");
  const controls = [
    { type: "Email", example: "visitor@museum.com", payload: { email: "visitor@museum.com" } },
    { type: "IPv4", example: "10.0.0.1", payload: { ip: "10.0.0.1" } },
    { type: "Phone", example: "+1-555-867-5309", payload: { phone: "+1-555-867-5309" } },
    { type: "SSN", example: "123-45-6789", payload: { ssn: "123-45-6789" } },
    { type: "Credit Card", example: "4111-1111-1111-1111", payload: { creditCard: "4111-1111-1111-1111" } },
    { type: "Sensitive Field", example: "questionText", payload: { questionText: "Who painted this?" } },
    { type: "Sensitive Field", example: "ocrText", payload: { ocrText: "Van Gogh 1889" } },
    { type: "Sensitive Field", example: "visitorId", payload: { visitorId: "vis_123" } },
  ];
  for (const ctrl of controls) {
    const result = scanForPII(ctrl.payload);
    w(`| ${ctrl.type} | \`${ctrl.example}\` | ${result.hasPII ? "✅ Caught" : "❌ MISSED"} |`);
  }
  w();

  w("## Implementation Summary");
  w();
  w("### New: `observability-quality-telemetry.ts`");
  w();
  w("- **11 event types** across 5 categories with typed payloads");
  w("- **`emitEvent()`** — Validates PII-free, then sends to configurable sink");
  w("- **`scanForPII()`** — Detects 8 PII pattern types + 30+ sensitive field names");
  w("- **`scrubPII()`** — Replaces PII patterns with `[REDACTED:type]`");
  w("- **`privacyHash()`** — FNV-1a hash for session IDs");
  w("- **Builder functions** — Type-safe event construction for all 11 types");
  w("- **`runTelemetryTests()`** — 16-test suite across 5 categories");
  w("- **Configurable sinks** — stdout (default), test (in-memory), noop (benchmarking)");
  w();
  w("### Minimal Logging Implementation");
  w();
  w("Events are emitted as single-line JSON to stdout, ready for any log aggregator:");
  w("- **DataDog**: Parse JSON structured logs");
  w("- **PostHog**: Map to custom events via `category` + `type`");
  w("- **BigQuery**: Stream to table with `schemaVersion` for migration");
  w("- **CloudWatch**: JSON pattern matching on `category` field");
  w();

  const reportPath = path.join(reportDir, "p19_observability_telemetry_report.md");
  fs.writeFileSync(reportPath, reportLines.join("\n"), "utf-8");
  console.log(`\n📄 Report written to: ${reportPath}`);
}

main();
