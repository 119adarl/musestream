#!/usr/bin/env tsx
/**
 * =============================================================================
 * Database Health Check Script
 * =============================================================================
 *
 * Usage:
 *   npx tsx scripts/db-health-check.ts
 *   npm run db:health
 *
 * Checks:
 *   1. Connection pool health (primary + read replica)
 *   2. Top slow queries (pg_stat_statements)
 *   3. Table sizes and vacuum status
 *   4. Index usage analysis
 *
 * Exit codes:
 *   0 = healthy
 *   1 = degraded (warnings)
 *   2 = unhealthy (critical issues)
 */

import { getFullHealthReport } from "../src/lib/db-monitor";

const DIVIDER = "═".repeat(70);
const THIN_DIVIDER = "─".repeat(70);

async function main() {
  console.log(`\n${DIVIDER}`);
  console.log("  MuseStream Database Health Report");
  console.log(`  ${new Date().toISOString()}`);
  console.log(DIVIDER);

  try {
    const report = await getFullHealthReport();

    // ─── Pool Health ───
    console.log("\n📊 CONNECTION POOL");
    console.log(THIN_DIVIDER);
    const p = report.pool;
    const statusIcon =
      p.status === "healthy" ? "✅" : p.status === "degraded" ? "⚠️" : "❌";
    console.log(`  Status:              ${statusIcon} ${p.status.toUpperCase()}`);
    console.log(`  Primary connected:   ${p.primaryConnected ? "✅" : "❌"} (${p.primaryLatencyMs}ms)`);
    console.log(`  Read replica:        ${p.readReplicaConnected ? "✅" : "❌"} (${p.readReplicaLatencyMs}ms)`);
    console.log(`  Active connections:  ${p.activeConnections} / ${p.maxConnections}`);
    console.log(`  Pool utilization:    ${p.poolUtilizationPercent}%`);

    // ─── Slow Queries ───
    if (report.slowQueries.length > 0) {
      console.log("\n🐌 TOP SLOW QUERIES");
      console.log(THIN_DIVIDER);
      for (const q of report.slowQueries) {
        const queryPreview = q.query.substring(0, 80).replace(/\n/g, " ");
        console.log(`  ${q.meanTimeMs}ms avg (${q.calls} calls) | ${queryPreview}...`);
        if (q.hitRatio < 90) {
          console.log(`    ⚠️  Cache hit ratio: ${q.hitRatio}% (below 90% threshold)`);
        }
      }
    } else {
      console.log("\n✅ No slow queries detected (pg_stat_statements may not be loaded)");
    }

    // ─── Table Stats ───
    if (report.tableStats.length > 0) {
      console.log("\n📋 TABLE STATISTICS");
      console.log(THIN_DIVIDER);
      console.log(
        "  " +
          "Table".padEnd(25) +
          "Rows".padStart(10) +
          "Size".padStart(12) +
          "Idx Size".padStart(12) +
          "Seq/Idx".padStart(12)
      );
      console.log("  " + "─".repeat(71));

      for (const t of report.tableStats) {
        const sizeStr = formatBytes(t.totalSizeBytes);
        const idxStr = formatBytes(t.indexSizeBytes);
        const scanRatio =
          t.seqScans + t.indexScans > 0
            ? `${t.seqScans}/${t.indexScans}`
            : "0/0";

        console.log(
          "  " +
            t.tableName.padEnd(25) +
            String(t.rowEstimate).padStart(10) +
            sizeStr.padStart(12) +
            idxStr.padStart(12) +
            scanRatio.padStart(12)
        );

        // Warn about high seq scan ratio
        if (t.seqScans > t.indexScans * 2 && t.rowEstimate > 1000) {
          console.log(`    ⚠️  High sequential scan ratio — consider indexing`);
        }

        // Warn about dead tuples
        if (t.deadTuples > t.rowEstimate * 0.1 && t.rowEstimate > 100) {
          console.log(`    ⚠️  ${t.deadTuples} dead tuples — consider running VACUUM`);
        }
      }
    }

    // ─── Overall Assessment ───
    console.log(`\n${DIVIDER}`);
    if (p.status === "unhealthy") {
      console.log("  ❌ RESULT: UNHEALTHY — Immediate action required");
      process.exit(2);
    } else if (
      p.status === "degraded" ||
      report.slowQueries.some((q) => q.meanTimeMs > 50)
    ) {
      console.log("  ⚠️  RESULT: DEGRADED — Review warnings above");
      process.exit(1);
    } else {
      console.log("  ✅ RESULT: HEALTHY — All systems nominal");
      process.exit(0);
    }
  } catch (error) {
    console.error("\n❌ Health check failed:", error);
    process.exit(2);
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

main();
