/**
 * =============================================================================
 * DATABASE PERFORMANCE MONITORING
 * =============================================================================
 *
 * Production monitoring utilities:
 *   - Query EXPLAIN ANALYZE for slow query diagnosis
 *   - Connection pool health metrics
 *   - pg_stat_statements integration for top-N slow queries
 *   - Database health check endpoint support
 *
 * Usage:
 *   import { explainQuery, getPoolHealth, getSlowQueries } from "@/lib/db-monitor";
 */

import { prisma, prismaRead } from "./db";

// =============================================================================
// QUERY EXPLAIN PLANS
// =============================================================================

export interface ExplainResult {
  query: string;
  plan: ExplainPlan[];
  executionTimeMs: number;
  planningTimeMs: number;
  warnings: string[];
}

export interface ExplainPlan {
  "Node Type": string;
  "Relation Name"?: string;
  "Index Name"?: string;
  "Startup Cost": number;
  "Total Cost": number;
  "Plan Rows": number;
  "Plan Width": number;
  "Actual Startup Time"?: number;
  "Actual Total Time"?: number;
  "Actual Rows"?: number;
  "Actual Loops"?: number;
  Plans?: ExplainPlan[];
  [key: string]: unknown;
}

/**
 * Run EXPLAIN ANALYZE on a raw SQL query.
 * Returns the query plan with actual execution times.
 *
 * WARNING: This executes the query! Use only in development/staging
 * or on read replicas in production.
 *
 * @example
 * ```ts
 * const result = await explainQuery(
 *   `SELECT * FROM "Museum" WHERE "externalId" = $1`,
 *   ["aic"]
 * );
 * console.log(result.plan);
 * console.log(`Execution: ${result.executionTimeMs}ms`);
 * ```
 */
export async function explainQuery(
  sql: string,
  params: unknown[] = [],
  options: { analyze?: boolean; buffers?: boolean; verbose?: boolean } = {}
): Promise<ExplainResult> {
  const { analyze = true, buffers = true, verbose = false } = options;

  const flags = [
    "FORMAT JSON",
    analyze ? "ANALYZE" : "",
    buffers ? "BUFFERS" : "",
    verbose ? "VERBOSE" : "",
  ]
    .filter(Boolean)
    .join(", ");

  const explainSql = `EXPLAIN (${flags}) ${sql}`;

  // Use read replica for explain queries when possible
  const client = prismaRead;

  const result = await client.$queryRawUnsafe<Array<{ "QUERY PLAN": ExplainPlan[] }>>(
    explainSql,
    ...params
  );

  const plan = result[0]?.["QUERY PLAN"] ?? [];
  const topNode = plan[0] as ExplainPlan & {
    "Execution Time"?: number;
    "Planning Time"?: number;
  };

  // Extract warnings (sequential scans on large tables, etc.)
  const warnings: string[] = [];
  detectPlanWarnings(plan, warnings);

  return {
    query: sql,
    plan,
    executionTimeMs: topNode?.["Execution Time"] ?? 0,
    planningTimeMs: topNode?.["Planning Time"] ?? 0,
    warnings,
  };
}

/**
 * Walk the query plan tree and detect performance warnings
 */
function detectPlanWarnings(plans: ExplainPlan[], warnings: string[]): void {
  for (const node of plans) {
    // Warn about sequential scans with many rows
    if (
      node["Node Type"] === "Seq Scan" &&
      (node["Actual Rows"] ?? node["Plan Rows"]) > 1000
    ) {
      warnings.push(
        `Sequential scan on "${node["Relation Name"]}" (${node["Actual Rows"] ?? node["Plan Rows"]} rows). ` +
          `Consider adding an index.`
      );
    }

    // Warn about hash joins with large build sides
    if (node["Node Type"] === "Hash Join" && (node["Actual Rows"] ?? 0) > 10000) {
      warnings.push(
        `Large hash join detected (${node["Actual Rows"]} rows). ` +
          `Consider restructuring the query.`
      );
    }

    // Warn about sorts that spill to disk
    if (
      node["Node Type"] === "Sort" &&
      (node as Record<string, unknown>)["Sort Method"] === "external merge"
    ) {
      warnings.push(
        `Sort spilled to disk. Increase work_mem or add a covering index.`
      );
    }

    // Recurse into child plans
    if (node.Plans) {
      detectPlanWarnings(node.Plans, warnings);
    }
  }
}

// =============================================================================
// CONNECTION POOL HEALTH
// =============================================================================

export interface PoolHealth {
  status: "healthy" | "degraded" | "unhealthy";
  primaryConnected: boolean;
  readReplicaConnected: boolean;
  primaryLatencyMs: number;
  readReplicaLatencyMs: number;
  activeConnections: number;
  maxConnections: number;
  poolUtilizationPercent: number;
  timestamp: string;
}

/**
 * Check database connection pool health.
 * Returns latency and connection utilization.
 */
export async function getPoolHealth(): Promise<PoolHealth> {
  const timestamp = new Date().toISOString();
  let primaryConnected = false;
  let readReplicaConnected = false;
  let primaryLatencyMs = -1;
  let readReplicaLatencyMs = -1;
  let activeConnections = 0;
  let maxConnections = 100;

  // Check primary connection
  try {
    const start = performance.now();
    await prisma.$queryRaw`SELECT 1`;
    primaryLatencyMs = Math.round((performance.now() - start) * 100) / 100;
    primaryConnected = true;
  } catch {
    primaryConnected = false;
  }

  // Check read replica connection
  try {
    const start = performance.now();
    await prismaRead.$queryRaw`SELECT 1`;
    readReplicaLatencyMs = Math.round((performance.now() - start) * 100) / 100;
    readReplicaConnected = true;
  } catch {
    readReplicaConnected = false;
  }

  // Get connection stats from pg_stat_activity
  try {
    const stats = await prisma.$queryRaw<
      Array<{ active: bigint; max_conn: bigint }>
    >`
      SELECT
        (SELECT count(*) FROM pg_stat_activity WHERE state = 'active') as active,
        (SELECT setting::bigint FROM pg_settings WHERE name = 'max_connections') as max_conn
    `;
    if (stats[0]) {
      activeConnections = Number(stats[0].active);
      maxConnections = Number(stats[0].max_conn);
    }
  } catch {
    // Non-critical — pool health still reports connectivity
  }

  const poolUtilizationPercent =
    maxConnections > 0
      ? Math.round((activeConnections / maxConnections) * 100)
      : 0;

  const status: PoolHealth["status"] =
    !primaryConnected
      ? "unhealthy"
      : poolUtilizationPercent > 80 || !readReplicaConnected
        ? "degraded"
        : "healthy";

  return {
    status,
    primaryConnected,
    readReplicaConnected,
    primaryLatencyMs,
    readReplicaLatencyMs,
    activeConnections,
    maxConnections,
    poolUtilizationPercent,
    timestamp,
  };
}

// =============================================================================
// SLOW QUERY ANALYSIS (pg_stat_statements)
// =============================================================================

export interface SlowQuery {
  query: string;
  calls: number;
  totalTimeMs: number;
  meanTimeMs: number;
  maxTimeMs: number;
  rows: number;
  sharedBlksHit: number;
  sharedBlksRead: number;
  hitRatio: number;
}

/**
 * Get the top N slowest queries from pg_stat_statements.
 * Requires the pg_stat_statements extension to be loaded.
 *
 * @param limit Number of queries to return (default: 20)
 * @param minCalls Minimum number of calls to include (default: 5)
 */
export async function getSlowQueries(
  limit: number = 20,
  minCalls: number = 5
): Promise<SlowQuery[]> {
  try {
    const results = await prismaRead.$queryRaw<SlowQuery[]>`
      SELECT
        query,
        calls,
        ROUND(total_exec_time::numeric, 2) as "totalTimeMs",
        ROUND(mean_exec_time::numeric, 2) as "meanTimeMs",
        ROUND(max_exec_time::numeric, 2) as "maxTimeMs",
        rows,
        shared_blks_hit as "sharedBlksHit",
        shared_blks_read as "sharedBlksRead",
        CASE
          WHEN (shared_blks_hit + shared_blks_read) = 0 THEN 100
          ELSE ROUND(
            (shared_blks_hit::numeric / (shared_blks_hit + shared_blks_read)::numeric) * 100,
            2
          )
        END as "hitRatio"
      FROM pg_stat_statements
      WHERE calls >= ${minCalls}
        AND query NOT LIKE '%pg_stat%'
        AND query NOT LIKE 'EXPLAIN%'
      ORDER BY mean_exec_time DESC
      LIMIT ${limit}
    `;

    return results;
  } catch (error) {
    console.warn(
      "[DB Monitor] pg_stat_statements not available:",
      error instanceof Error ? error.message : String(error)
    );
    return [];
  }
}

// =============================================================================
// TABLE STATISTICS
// =============================================================================

export interface TableStats {
  tableName: string;
  rowEstimate: number;
  totalSizeBytes: number;
  indexSizeBytes: number;
  seqScans: number;
  indexScans: number;
  lastVacuum: string | null;
  lastAnalyze: string | null;
  deadTuples: number;
}

/**
 * Get table statistics for capacity planning and monitoring.
 */
export async function getTableStats(): Promise<TableStats[]> {
  try {
    const results = await prismaRead.$queryRaw<TableStats[]>`
      SELECT
        relname as "tableName",
        n_live_tup as "rowEstimate",
        pg_total_relation_size(quote_ident(relname))::bigint as "totalSizeBytes",
        pg_indexes_size(quote_ident(relname))::bigint as "indexSizeBytes",
        seq_scan as "seqScans",
        idx_scan as "indexScans",
        last_vacuum::text as "lastVacuum",
        last_analyze::text as "lastAnalyze",
        n_dead_tup as "deadTuples"
      FROM pg_stat_user_tables
      WHERE schemaname = 'public'
      ORDER BY pg_total_relation_size(quote_ident(relname)) DESC
    `;

    return results;
  } catch (error) {
    console.warn(
      "[DB Monitor] Failed to get table stats:",
      error instanceof Error ? error.message : String(error)
    );
    return [];
  }
}

// =============================================================================
// HEALTH CHECK SCRIPT SUPPORT
// =============================================================================

/**
 * Full database health report — used by scripts/db-health-check.ts
 */
export async function getFullHealthReport(): Promise<{
  pool: PoolHealth;
  slowQueries: SlowQuery[];
  tableStats: TableStats[];
  timestamp: string;
}> {
  const [pool, slowQueries, tableStats] = await Promise.all([
    getPoolHealth(),
    getSlowQueries(10),
    getTableStats(),
  ]);

  return {
    pool,
    slowQueries,
    tableStats,
    timestamp: new Date().toISOString(),
  };
}
