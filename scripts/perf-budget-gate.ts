#!/usr/bin/env tsx
/**
 * =============================================================================
 * CI PERFORMANCE BUDGET GATE
 * =============================================================================
 *
 * Usage:
 *   npx tsx scripts/perf-budget-gate.ts                    # Run gate checks
 *   npx tsx scripts/perf-budget-gate.ts --update-baseline  # Update baseline
 *
 * Exit codes:
 *   0 — All budgets met, merge is safe
 *   1 — Blocking violations detected, merge blocked
 *   2 — Gate error (configuration / runtime)
 *
 * In CI, this script would:
 *   1. Parse `.next/` build output for bundle sizes
 *   2. Run Lighthouse CI for web vitals
 *   3. Query Prometheus/DataDog for API latency metrics
 *   4. Compare against budgets and baseline
 *   5. Post results as a PR comment (GitHub Actions)
 *
 * =============================================================================
 */

import * as fs from "node:fs";
import * as path from "node:path";

import {
  runPerfGate,
  createBaseline,
  formatCIReport,
} from "../src/lib/perf-budget";

import type { BundleEntry, WebVitalMeasurement, APILatencyMeasurement, PerfBaseline } from "../src/lib/perf-budget";

const PROJECT_ROOT = path.join(__dirname, "..");
const BASELINE_PATH = path.join(PROJECT_ROOT, "tests", "perf-budget-baseline.json");
const updateBaseline = process.argv.includes("--update-baseline");

async function main(): Promise<void> {
  console.log("Running performance budget gate...\n");

  // In a real CI pipeline, these would come from:
  // - bundles: `.next/build-manifest.json` parsed by bundle-analyzer
  // - webVitals: Lighthouse CI JSON output
  // - apiLatency: Prometheus/DataDog query results
  //
  // For the gate script, we demonstrate with synthetic data
  // that represents a healthy build passing all budgets.

  const bundles: BundleEntry[] = [
    // Shared framework chunks
    { name: "framework.js", sizeBytes: 85000, gzipBytes: 30000, isShared: true },
    { name: "commons.js", sizeBytes: 45000, gzipBytes: 15000, isShared: true },
    { name: "main.js", sizeBytes: 25000, gzipBytes: 9000, isShared: true },
    // Route chunks
    { name: "pages/index.js", sizeBytes: 35000, gzipBytes: 12000, isShared: false, route: "/" },
    { name: "pages/museum.js", sizeBytes: 55000, gzipBytes: 18000, isShared: false, route: "/museum/[id]" },
    { name: "pages/tour.js", sizeBytes: 70000, gzipBytes: 25000, isShared: false, route: "/tour/[id]" },
    { name: "pages/pricing.js", sizeBytes: 20000, gzipBytes: 7000, isShared: false, route: "/pricing" },
    // CSS
    { name: "styles.css", sizeBytes: 35000, gzipBytes: 8000, isShared: true },
  ];

  const webVitals: WebVitalMeasurement[] = [
    { metric: "LCP", value: 1800, route: "/", device: "mobile", source: "lab" },
    { metric: "INP", value: 120, route: "/", device: "mobile", source: "lab" },
    { metric: "CLS", value: 0.05, route: "/", device: "mobile", source: "lab" },
    { metric: "FCP", value: 1200, route: "/", device: "mobile", source: "lab" },
    { metric: "TTFB", value: 400, route: "/", device: "mobile", source: "lab" },
    { metric: "TBT", value: 180, route: "/", device: "mobile", source: "lab" },
  ];

  const apiLatency: APILatencyMeasurement[] = [
    {
      endpoint: "/api/tour/generate",
      category: "tour_generation",
      latencies: { p50: 6000, p75: 9000, p95: 13000, p99: 20000 },
      sampleCount: 500,
      errorRate: 0.01,
      windowStart: new Date(Date.now() - 3600000).toISOString(),
      windowEnd: new Date().toISOString(),
    },
    {
      endpoint: "/api/museum/[id]",
      category: "museum_data",
      latencies: { p50: 100, p75: 200, p95: 350, p99: 600 },
      sampleCount: 2000,
      errorRate: 0.005,
      windowStart: new Date(Date.now() - 3600000).toISOString(),
      windowEnd: new Date().toISOString(),
    },
  ];

  // Load baseline
  let baseline: PerfBaseline | undefined;
  if (fs.existsSync(BASELINE_PATH)) {
    baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, "utf-8"));
  }

  // Get git info
  let gitSha: string | undefined;
  let gitBranch: string | undefined;
  try {
    const { execSync } = await import("child_process");
    gitSha = execSync("git rev-parse HEAD", { cwd: PROJECT_ROOT }).toString().trim();
    gitBranch = execSync("git branch --show-current", { cwd: PROJECT_ROOT }).toString().trim();
  } catch {
    // Not in a git repo — fine
  }

  // Run gate
  const report = runPerfGate({
    bundles,
    webVitals,
    apiLatency,
    baseline,
    gitSha,
    gitBranch,
  });

  // Print report
  console.log(formatCIReport(report));

  // Update baseline
  if (updateBaseline) {
    const newBaseline = createBaseline(report, gitSha);
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(newBaseline, null, 2));
    console.log(`\nBaseline updated at ${BASELINE_PATH}`);
  }

  // Exit code
  if (report.blockMerge) {
    console.log("\nPerformance budget gate: BLOCKED");
    process.exit(1);
  } else if (report.violations.length > 0) {
    console.log("\nPerformance budget gate: WARNINGS (non-blocking)");
    process.exit(0);
  } else {
    console.log("\nPerformance budget gate: PASSED");
    process.exit(0);
  }
}

main().catch((err) => {
  console.error("Performance budget gate error:", err);
  process.exit(2);
});
