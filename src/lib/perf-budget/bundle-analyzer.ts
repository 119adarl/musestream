/**
 * =============================================================================
 * BUNDLE ANALYZER — Parse build output & check against size budgets
 * =============================================================================
 *
 * Supports:
 *   - Next.js `.next/build-manifest.json` + `next/dist/server/pages-manifest.json`
 *   - Generic JSON input (for custom build tools)
 *   - Manual bundle entry arrays (for testing)
 *
 * =============================================================================
 */

import type {
  BundleEntry,
  BundleBudget,
  BundleCheckResult,
  PerfViolation,
} from "./budget-types";

import { BUNDLE_BUDGETS } from "./budgets";

// =============================================================================
// BUNDLE CHECK
// =============================================================================

/** Check a set of bundle entries against all bundle budgets */
export function checkBundleBudgets(
  entries: BundleEntry[],
  budgets: BundleBudget[] = BUNDLE_BUDGETS,
): BundleCheckResult[] {
  return budgets.map((budget) => checkSingleBudget(entries, budget));
}

function checkSingleBudget(
  entries: BundleEntry[],
  budget: BundleBudget,
): BundleCheckResult {
  const relevant = filterEntries(entries, budget);
  const totalParsed = relevant.reduce((s, e) => s + e.sizeBytes, 0);
  const totalGzip = relevant.reduce((s, e) => s + e.gzipBytes, 0);

  const withinParsed = totalParsed <= budget.maxBytes;
  const withinGzip = totalGzip <= budget.maxGzipBytes;
  const passed = withinParsed && withinGzip;

  const overageBytes = Math.max(0, totalParsed - budget.maxBytes);
  const overagePct = budget.maxBytes > 0 ? (overageBytes / budget.maxBytes) * 100 : 0;

  return {
    budget,
    actualBytes: totalParsed,
    actualGzipBytes: totalGzip,
    withinParsed,
    withinGzip,
    passed,
    overageBytes,
    overagePct: Math.round(overagePct * 10) / 10,
  };
}

function filterEntries(entries: BundleEntry[], budget: BundleBudget): BundleEntry[] {
  switch (budget.scope) {
    case "total_js":
      return entries.filter((e) => isJS(e.name));
    case "total_css":
      return entries.filter((e) => isCSS(e.name));
    case "initial_js":
      return entries.filter((e) => isJS(e.name) && e.isShared);
    case "route_js":
      return entries.filter(
        (e) => isJS(e.name) && e.route === budget.routePattern && !e.isShared,
      );
    case "route_css":
      return entries.filter(
        (e) => isCSS(e.name) && e.route === budget.routePattern && !e.isShared,
      );
    case "image":
      return entries.filter((e) => isImage(e.name));
    case "font":
      return entries.filter((e) => isFont(e.name));
    default:
      return entries;
  }
}

function isJS(name: string): boolean {
  return /\.(js|mjs|cjs|jsx|tsx?)$/.test(name);
}

function isCSS(name: string): boolean {
  return /\.(css|scss|sass)$/.test(name);
}

function isImage(name: string): boolean {
  return /\.(png|jpg|jpeg|gif|webp|avif|svg|ico)$/.test(name);
}

function isFont(name: string): boolean {
  return /\.(woff2?|ttf|otf|eot)$/.test(name);
}

// =============================================================================
// VIOLATION GENERATOR
// =============================================================================

/** Convert bundle check results into violations */
export function bundleViolations(results: BundleCheckResult[]): PerfViolation[] {
  const violations: PerfViolation[] = [];

  for (const r of results) {
    if (r.passed) continue;

    const isCritical = r.overagePct > 20;
    violations.push({
      id: `bundle-${r.budget.id}`,
      category: "bundle_size",
      severity: isCritical ? "critical" : "warning",
      enforcement: r.budget.enforcement,
      title: `${r.budget.label} exceeds budget`,
      description: `${r.budget.label}: ${formatBytes(r.actualBytes)} parsed (${formatBytes(r.actualGzipBytes)} gzip) exceeds ${formatBytes(r.budget.maxBytes)} budget by ${r.overagePct}%`,
      actual: formatBytes(r.actualBytes),
      target: formatBytes(r.budget.maxBytes),
      overage: `+${formatBytes(r.overageBytes)} (+${r.overagePct}%)`,
      affected: r.budget.routePattern ?? "all routes",
      remediation: "", // Filled by remediation engine
    });
  }

  return violations;
}

// =============================================================================
// NEXT.JS BUILD OUTPUT PARSER
// =============================================================================

/** Parse Next.js build manifest into BundleEntry[] */
export function parseNextBuildOutput(buildManifest: NextBuildManifest): BundleEntry[] {
  const entries: BundleEntry[] = [];
  const seenChunks = new Set<string>();

  // Shared/framework chunks
  for (const chunk of buildManifest.pages?.["/_app"] ?? []) {
    if (!seenChunks.has(chunk)) {
      seenChunks.add(chunk);
      entries.push({
        name: chunk,
        sizeBytes: buildManifest.sizes?.[chunk]?.parsed ?? 0,
        gzipBytes: buildManifest.sizes?.[chunk]?.gzip ?? 0,
        isShared: true,
      });
    }
  }

  // Per-route chunks
  for (const [route, chunks] of Object.entries(buildManifest.pages ?? {})) {
    if (route === "/_app" || route === "/_error" || route === "/_document") continue;
    for (const chunk of chunks) {
      if (!seenChunks.has(chunk)) {
        seenChunks.add(chunk);
        entries.push({
          name: chunk,
          sizeBytes: buildManifest.sizes?.[chunk]?.parsed ?? 0,
          gzipBytes: buildManifest.sizes?.[chunk]?.gzip ?? 0,
          isShared: false,
          route,
        });
      }
    }
  }

  return entries;
}

/** Simplified Next.js build manifest shape */
export interface NextBuildManifest {
  pages?: Record<string, string[]>;
  sizes?: Record<string, { parsed: number; gzip: number }>;
}

// =============================================================================
// UTILS
// =============================================================================

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
