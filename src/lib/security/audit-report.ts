/**
 * =============================================================================
 * AUDIT REPORT — Snapshot generator for CI blocking
 * =============================================================================
 *
 * Generates two report formats:
 *
 *   1. **JSON snapshot** — Machine-readable, diffable, stored in repo.
 *      Used by CI to detect new security issues.
 *
 *   2. **Human-readable** — Console output with severity coloring.
 *      Displayed in CI logs on failure.
 *
 * CI workflow:
 *   1. Run audit → generate snapshot
 *   2. Compare snapshot against committed baseline
 *   3. If new CRITICAL/HIGH findings → CI fails
 *   4. Developer must either fix the issue or update the baseline
 *
 * =============================================================================
 */

import type { RouteAnalysis } from "./route-inventory";
import type { AuditFinding, FindingSeverity } from "./audit-checks";

// =============================================================================
// TYPES
// =============================================================================

export interface AuditSnapshot {
  /** Schema version for backward compatibility */
  schemaVersion: 1;
  /** When the audit was run */
  generatedAt: string;
  /** Git SHA if available */
  gitSha?: string;
  /** Summary counts */
  summary: {
    totalRoutes: number;
    totalFindings: number;
    bySeverity: Record<FindingSeverity, number>;
    byCategory: Record<string, number>;
    blocking: boolean;
  };
  /** Route inventory summary (no source code) */
  routes: Array<{
    urlPattern: string;
    methods: string[];
    middlewareProtection: string;
    hasHandlerAuth: boolean;
    hasRateLimit: boolean;
    tags: string[];
  }>;
  /** All findings */
  findings: AuditFinding[];
  /** Fingerprints of all findings (for diff comparison) */
  fingerprints: string[];
}

// =============================================================================
// SNAPSHOT GENERATION
// =============================================================================

/**
 * Generate a deterministic fingerprint for a finding.
 * Used for diffing between runs.
 */
function fingerprintFinding(f: AuditFinding): string {
  return `${f.ruleId}:${f.route}:${f.severity}`;
}

/**
 * Generate the full audit snapshot.
 */
export function generateSnapshot(
  inventory: RouteAnalysis[],
  findings: AuditFinding[],
  gitSha?: string,
): AuditSnapshot {
  const bySeverity: Record<FindingSeverity, number> = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    INFO: 0,
  };

  const byCategory: Record<string, number> = {};

  for (const f of findings) {
    bySeverity[f.severity]++;
    byCategory[f.category] = (byCategory[f.category] || 0) + 1;
  }

  const blocking = bySeverity.CRITICAL > 0 || bySeverity.HIGH > 0;

  const routes = inventory
    .map((r) => ({
      urlPattern: r.urlPattern,
      methods: r.methods,
      middlewareProtection: r.middlewareProtection,
      hasHandlerAuth: r.guards.hasAnyAuth,
      hasRateLimit: r.rateLimit.hasRateLimit,
      tags: r.tags,
    }))
    .sort((a, b) => a.urlPattern.localeCompare(b.urlPattern));

  const sortedFindings = [...findings].sort((a, b) => {
    const sevOrder = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];
    const sevDiff = sevOrder.indexOf(a.severity) - sevOrder.indexOf(b.severity);
    if (sevDiff !== 0) return sevDiff;
    return a.route.localeCompare(b.route);
  });

  const fingerprints = sortedFindings
    .map(fingerprintFinding)
    .sort();

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    gitSha,
    summary: {
      totalRoutes: inventory.length,
      totalFindings: findings.length,
      bySeverity,
      byCategory,
      blocking,
    },
    routes,
    findings: sortedFindings,
    fingerprints,
  };
}

// =============================================================================
// DIFF COMPARISON
// =============================================================================

export interface SnapshotDiff {
  /** New findings (not in baseline) */
  newFindings: AuditFinding[];
  /** Resolved findings (in baseline but not current) */
  resolvedFindings: string[];
  /** Whether the diff contains blocking new findings */
  hasNewBlocking: boolean;
  /** Summary */
  summary: string;
}

/**
 * Compare current snapshot against a baseline.
 * Returns new findings, resolved findings, and whether CI should block.
 */
export function diffSnapshots(
  current: AuditSnapshot,
  baseline: AuditSnapshot,
): SnapshotDiff {
  const baselineSet = new Set(baseline.fingerprints);
  const currentSet = new Set(current.fingerprints);

  const newFingerprints = current.fingerprints.filter(
    (fp) => !baselineSet.has(fp),
  );
  const resolvedFingerprints = baseline.fingerprints.filter(
    (fp) => !currentSet.has(fp),
  );

  const newFindings = current.findings.filter((f) =>
    newFingerprints.includes(fingerprintFinding(f)),
  );

  const hasNewBlocking = newFindings.some(
    (f) => f.severity === "CRITICAL" || f.severity === "HIGH",
  );

  const summary = [
    `Findings: ${current.summary.totalFindings} total`,
    `New: ${newFindings.length}`,
    `Resolved: ${resolvedFingerprints.length}`,
    hasNewBlocking ? "⚠️  NEW BLOCKING FINDINGS" : "✓ No new blocking findings",
  ].join(" | ");

  return {
    newFindings,
    resolvedFindings: resolvedFingerprints,
    hasNewBlocking,
    summary,
  };
}

// =============================================================================
// HUMAN-READABLE OUTPUT
// =============================================================================

const SEVERITY_ICONS: Record<FindingSeverity, string> = {
  CRITICAL: "🔴",
  HIGH: "🟠",
  MEDIUM: "🟡",
  LOW: "🔵",
  INFO: "⚪",
};

/**
 * Format the audit report for console output.
 */
export function formatReport(snapshot: AuditSnapshot): string {
  const lines: string[] = [];

  lines.push("╔══════════════════════════════════════════════════════════╗");
  lines.push("║         ENDPOINT SECURITY AUDIT REPORT                 ║");
  lines.push("╚══════════════════════════════════════════════════════════╝");
  lines.push("");
  lines.push(`Generated: ${snapshot.generatedAt}`);
  if (snapshot.gitSha) lines.push(`Git SHA:   ${snapshot.gitSha}`);
  lines.push(`Routes:    ${snapshot.summary.totalRoutes}`);
  lines.push(`Findings:  ${snapshot.summary.totalFindings}`);
  lines.push("");

  // Severity breakdown
  lines.push("── Severity Breakdown ──────────────────────────────────────");
  for (const sev of ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"] as FindingSeverity[]) {
    const count = snapshot.summary.bySeverity[sev];
    if (count > 0) {
      lines.push(`  ${SEVERITY_ICONS[sev]} ${sev}: ${count}`);
    }
  }
  lines.push("");

  // Category breakdown
  lines.push("── Category Breakdown ──────────────────────────────────────");
  for (const [cat, count] of Object.entries(snapshot.summary.byCategory)) {
    lines.push(`  ${cat}: ${count}`);
  }
  lines.push("");

  // Route inventory summary
  lines.push("── Route Inventory ─────────────────────────────────────────");
  const protectionCounts: Record<string, number> = {};
  for (const r of snapshot.routes) {
    protectionCounts[r.middlewareProtection] =
      (protectionCounts[r.middlewareProtection] || 0) + 1;
  }
  for (const [prot, count] of Object.entries(protectionCounts).sort()) {
    lines.push(`  ${prot}: ${count} routes`);
  }
  const withAuth = snapshot.routes.filter((r) => r.hasHandlerAuth).length;
  const withRateLimit = snapshot.routes.filter((r) => r.hasRateLimit).length;
  lines.push(`  Handler-level auth: ${withAuth}/${snapshot.routes.length}`);
  lines.push(`  Rate-limited: ${withRateLimit}/${snapshot.routes.length}`);
  lines.push("");

  // Findings detail
  if (snapshot.findings.length > 0) {
    lines.push("── Findings ────────────────────────────────────────────────");
    for (const f of snapshot.findings) {
      lines.push(
        `  ${SEVERITY_ICONS[f.severity]} [${f.ruleId}] ${f.title}`,
      );
      lines.push(`    Route: ${f.route}`);
      lines.push(`    File:  ${f.filePath}`);
      lines.push(`    ${f.description}`);
      lines.push(`    Fix:   ${f.remediation}`);
      lines.push("");
    }
  }

  // Verdict
  lines.push("══════════════════════════════════════════════════════════");
  if (snapshot.summary.blocking) {
    lines.push(
      `❌ BLOCKING: ${snapshot.summary.bySeverity.CRITICAL} critical, ${snapshot.summary.bySeverity.HIGH} high findings`,
    );
    lines.push("   Fix CRITICAL and HIGH findings before merging.");
  } else {
    lines.push("✅ PASS: No critical or high-severity findings.");
  }
  lines.push("══════════════════════════════════════════════════════════");

  return lines.join("\n");
}

/**
 * Format a diff report for console output.
 */
export function formatDiffReport(diff: SnapshotDiff): string {
  const lines: string[] = [];

  lines.push("── Snapshot Diff ───────────────────────────────────────────");
  lines.push(`  ${diff.summary}`);
  lines.push("");

  if (diff.newFindings.length > 0) {
    lines.push("  NEW FINDINGS:");
    for (const f of diff.newFindings) {
      lines.push(
        `    ${SEVERITY_ICONS[f.severity]} [${f.ruleId}] ${f.title} — ${f.route}`,
      );
    }
    lines.push("");
  }

  if (diff.resolvedFindings.length > 0) {
    lines.push("  RESOLVED:");
    for (const fp of diff.resolvedFindings) {
      lines.push(`    ✓ ${fp}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}
