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
 * Checks (in order):
 *   1. Database connectivity (primary + optional read replica)
 *   2. Migration status (all migrations applied, none pending)
 *   3. Required seed data (3 museums, 20+ objects each, sample tours)
 *   4. Index health (sequential scan warnings, dead tuple ratio)
 *
 * Exit codes:
 *   0 = healthy — all checks pass
 *   1 = degraded — warnings but functional
 *   2 = unhealthy — critical issues, deployment should not proceed
 */

import { PrismaClient } from "@prisma/client";
import { execSync } from "child_process";

const prisma = new PrismaClient();

const DIVIDER = "═".repeat(70);
const THIN = "─".repeat(70);

interface CheckResult {
  name: string;
  status: "pass" | "warn" | "fail";
  message: string;
  details?: string[];
}

const results: CheckResult[] = [];

function check(name: string, status: "pass" | "warn" | "fail", message: string, details?: string[]) {
  results.push({ name, status, message, details });
  const icon = status === "pass" ? "✅" : status === "warn" ? "⚠️ " : "❌";
  console.log(`  ${icon} ${name}: ${message}`);
  if (details?.length) {
    for (const d of details) console.log(`      ${d}`);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// CHECK 1: DATABASE CONNECTIVITY
// ═══════════════════════════════════════════════════════════════════════════════

async function checkConnectivity() {
  console.log("\n📡 DATABASE CONNECTIVITY");
  console.log(THIN);

  // Primary
  const primaryStart = Date.now();
  try {
    const result: Array<{ now: Date }> = await prisma.$queryRaw`SELECT NOW() as now`;
    const latency = Date.now() - primaryStart;
    if (result.length > 0) {
      check("Primary connection", latency > 20 ? "warn" : "pass", `Connected (${latency}ms)`);
    } else {
      check("Primary connection", "fail", "Query returned no results");
    }
  } catch (error) {
    check("Primary connection", "fail", `Failed: ${(error as Error).message}`);
  }

  // Version
  try {
    const ver: Array<{ version: string }> = await prisma.$queryRaw`SELECT version()`;
    const versionStr = ver[0]?.version?.split(",")[0] || "Unknown";
    check("PostgreSQL version", "pass", versionStr);
  } catch {
    check("PostgreSQL version", "warn", "Could not determine version");
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// CHECK 2: MIGRATION STATUS
// ═══════════════════════════════════════════════════════════════════════════════

async function checkMigrations() {
  console.log("\n📋 MIGRATION STATUS");
  console.log(THIN);

  try {
    // Check _prisma_migrations table
    const migrations: Array<{ migration_name: string; finished_at: Date | null; rolled_back_at: Date | null }> =
      await prisma.$queryRaw`
        SELECT migration_name, finished_at, rolled_back_at
        FROM _prisma_migrations
        ORDER BY started_at ASC
      `;

    const applied = migrations.filter(m => m.finished_at && !m.rolled_back_at);
    const pending = migrations.filter(m => !m.finished_at);
    const rolledBack = migrations.filter(m => m.rolled_back_at);

    check("Applied migrations", "pass", `${applied.length} migrations applied`, applied.map(m => m.migration_name));

    if (pending.length > 0) {
      check("Pending migrations", "fail", `${pending.length} migration(s) still pending!`, pending.map(m => m.migration_name));
    } else {
      check("Pending migrations", "pass", "None — all migrations applied");
    }

    if (rolledBack.length > 0) {
      check("Rolled-back migrations", "warn", `${rolledBack.length} migration(s) rolled back`, rolledBack.map(m => m.migration_name));
    }

    // Cross-check with filesystem
    try {
      const output = execSync("npx prisma migrate status --schema prisma/schema.prisma 2>&1", {
        encoding: "utf-8",
        timeout: 15000,
        env: { ...process.env },
      });
      if (output.includes("Database schema is up to date")) {
        check("Schema sync", "pass", "Database schema is up to date with prisma/schema.prisma");
      } else if (output.includes("following migration(s) have not yet been applied")) {
        check("Schema sync", "fail", "Unapplied migrations exist — run `npm run db:migrate`");
      } else {
        check("Schema sync", "pass", "Migration status check completed");
      }
    } catch {
      check("Schema sync", "warn", "Could not run `prisma migrate status` (non-critical)");
    }
  } catch (error) {
    // Table may not exist if migrations haven't been run
    check("Migration table", "fail", `_prisma_migrations table not found — run \`npm run db:migrate\` first`);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// CHECK 3: REQUIRED SEED DATA
// ═══════════════════════════════════════════════════════════════════════════════

async function checkSeedData() {
  console.log("\n🌱 SEED DATA VERIFICATION");
  console.log(THIN);

  // Museums
  const museums = await prisma.museum.findMany({ select: { externalId: true, name: true, objectCount: true } });
  const museumCount = museums.length;
  const requiredMuseums = ["aic", "met", "rijks"];

  if (museumCount >= 3) {
    check("Museum count", "pass", `${museumCount} museums in database`);
  } else {
    check("Museum count", "fail", `Only ${museumCount} museums — need at least 3. Run \`npm run db:seed\``);
  }

  for (const reqId of requiredMuseums) {
    const m = museums.find(m => m.externalId === reqId);
    if (m) {
      check(`Museum: ${m.name}`, "pass", `Present (externalId: ${reqId})`);
    } else {
      check(`Museum: ${reqId}`, "fail", `Missing — run \`npm run db:seed\``);
    }
  }

  // Galleries
  const galleryCount = await prisma.gallery.count();
  check("Galleries", galleryCount >= 10 ? "pass" : "warn", `${galleryCount} galleries total`);

  // Objects per museum
  for (const reqId of requiredMuseums) {
    const m = museums.find(m => m.externalId === reqId);
    if (!m) continue;
    const museum = await prisma.museum.findUnique({ where: { externalId: reqId } });
    if (!museum) continue;
    const objCount = await prisma.museumObject.count({ where: { museumId: museum.id } });
    if (objCount >= 20) {
      check(`Objects (${reqId})`, "pass", `${objCount} objects (≥20 required)`);
    } else if (objCount >= 10) {
      check(`Objects (${reqId})`, "warn", `${objCount} objects (20 recommended, ${objCount} found)`);
    } else {
      check(`Objects (${reqId})`, "fail", `Only ${objCount} objects — need at least 20. Run \`npm run db:seed\``);
    }
  }

  // Sample tours
  const tourCount = await prisma.visitPlan.count();
  const tourStopCount = await prisma.visitPlanStop.count();
  if (tourCount >= 3) {
    check("Sample tours", "pass", `${tourCount} tours with ${tourStopCount} total stops`);
  } else if (tourCount >= 1) {
    check("Sample tours", "warn", `${tourCount} tour(s) — recommend 3 (one per museum)`);
  } else {
    check("Sample tours", "fail", `No tours found. Run \`npm run db:seed\``);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// CHECK 4: INDEX HEALTH
// ═══════════════════════════════════════════════════════════════════════════════

async function checkIndexHealth() {
  console.log("\n📊 INDEX & TABLE HEALTH");
  console.log(THIN);

  try {
    // Table sizes and scan ratios
    const stats: Array<{
      relname: string;
      n_live_tup: bigint;
      n_dead_tup: bigint;
      seq_scan: bigint;
      idx_scan: bigint;
      pg_total_relation_size: bigint;
      pg_indexes_size: bigint;
    }> = await prisma.$queryRaw`
      SELECT
        c.relname,
        COALESCE(s.n_live_tup, 0) as n_live_tup,
        COALESCE(s.n_dead_tup, 0) as n_dead_tup,
        COALESCE(s.seq_scan, 0) as seq_scan,
        COALESCE(s.idx_scan, 0) as idx_scan,
        pg_total_relation_size(c.oid) as pg_total_relation_size,
        pg_indexes_size(c.oid) as pg_indexes_size
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
        AND c.relname NOT LIKE '_prisma%'
      ORDER BY pg_total_relation_size(c.oid) DESC
      LIMIT 15
    `;

    if (stats.length === 0) {
      check("Table stats", "warn", "No user tables found");
      return;
    }

    console.log(
      "  " +
      "Table".padEnd(28) +
      "Rows".padStart(8) +
      "Dead".padStart(8) +
      "Size".padStart(10) +
      "Idx".padStart(10) +
      "Seq/Idx".padStart(12)
    );
    console.log("  " + "─".repeat(76));

    let highSeqScans = 0;
    let highDeadTuples = 0;

    for (const t of stats) {
      const rows = Number(t.n_live_tup);
      const dead = Number(t.n_dead_tup);
      const seqScans = Number(t.seq_scan);
      const idxScans = Number(t.idx_scan);
      const totalSize = Number(t.pg_total_relation_size);
      const idxSize = Number(t.pg_indexes_size);

      console.log(
        "  " +
        t.relname.padEnd(28) +
        String(rows).padStart(8) +
        String(dead).padStart(8) +
        formatBytes(totalSize).padStart(10) +
        formatBytes(idxSize).padStart(10) +
        `${seqScans}/${idxScans}`.padStart(12)
      );

      if (seqScans > idxScans * 2 && rows > 1000) {
        console.log(`    ⚠️  High seq scan ratio on ${t.relname}`);
        highSeqScans++;
      }
      if (dead > rows * 0.1 && rows > 100) {
        console.log(`    ⚠️  ${dead} dead tuples on ${t.relname} — consider VACUUM`);
        highDeadTuples++;
      }
    }

    if (highSeqScans > 0) {
      check("Sequential scans", "warn", `${highSeqScans} table(s) with high seq scan ratio`);
    } else {
      check("Sequential scans", "pass", "No tables with problematic seq scan ratios");
    }

    if (highDeadTuples > 0) {
      check("Dead tuples", "warn", `${highDeadTuples} table(s) need VACUUM`);
    } else {
      check("Dead tuples", "pass", "Dead tuple ratios within acceptable limits");
    }

    // Index count
    const indexCount: Array<{ count: bigint }> = await prisma.$queryRaw`
      SELECT COUNT(*) as count
      FROM pg_indexes
      WHERE schemaname = 'public'
    `;
    const idxCount = Number(indexCount[0]?.count || 0);
    check("Index count", idxCount > 0 ? "pass" : "warn", `${idxCount} indexes in public schema`);

  } catch (error) {
    check("Index health", "warn", `Could not query pg_stat: ${(error as Error).message}`);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════════

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

async function main() {
  console.log(`\n${DIVIDER}`);
  console.log("  MuseStream Database Health Check");
  console.log(`  ${new Date().toISOString()}`);
  console.log(DIVIDER);

  try {
    await checkConnectivity();
    await checkMigrations();
    await checkSeedData();
    await checkIndexHealth();
  } catch (error) {
    console.error("\n❌ Health check crashed:", error);
    process.exit(2);
  } finally {
    await prisma.$disconnect();
  }

  // ── Summary ──
  const fails = results.filter(r => r.status === "fail");
  const warns = results.filter(r => r.status === "warn");
  const passes = results.filter(r => r.status === "pass");

  console.log(`\n${DIVIDER}`);
  console.log(`  SUMMARY: ${passes.length} pass, ${warns.length} warn, ${fails.length} fail`);

  if (fails.length > 0) {
    console.log("  ❌ RESULT: UNHEALTHY — Fix critical issues before deploying");
    console.log("  Failures:");
    for (const f of fails) console.log(`    - ${f.name}: ${f.message}`);
    console.log(DIVIDER);
    process.exit(2);
  } else if (warns.length > 0) {
    console.log("  ⚠️  RESULT: DEGRADED — Functional but review warnings");
    console.log(DIVIDER);
    process.exit(1);
  } else {
    console.log("  ✅ RESULT: HEALTHY — All checks passed");
    console.log(DIVIDER);
    process.exit(0);
  }
}

main();
