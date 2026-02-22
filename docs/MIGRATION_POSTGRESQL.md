# MuseStream: PostgreSQL Database Guide

**Complete database setup, migration, seeding, and operations guide.**

---

## Table of Contents

1. [Quick Start — From Scratch](#quick-start--from-scratch)
2. [Overview](#overview)
3. [Architecture Changes](#architecture-changes)
4. [Prerequisites](#prerequisites)
5. [Development Setup](#development-setup)
6. [Database Seeding](#database-seeding)
7. [Health Checks](#health-checks)
8. [CI/CD Integration](#cicd-integration)
9. [Data Migration from SQLite](#data-migration-from-sqlite)
10. [Production Deployment — Zero Downtime](#production-deployment--zero-downtime)
11. [Connection Pooling (PgBouncer)](#connection-pooling-pgbouncer)
12. [Read Replicas](#read-replicas)
13. [Performance Tuning](#performance-tuning)
14. [Monitoring & Alerting](#monitoring--alerting)
15. [Rollback Procedures](#rollback-procedures)
16. [Environment Variables Reference](#environment-variables-reference)
17. [Troubleshooting](#troubleshooting)

---

## Quick Start — From Scratch

Set up the entire database in under 2 minutes:

```bash
# 1. Start PostgreSQL (Docker required)
docker compose up -d postgres

# 2. Wait for healthy status
docker compose ps  # should show "healthy"

# 3. Set env vars (create .env if needed)
echo 'DATABASE_URL="postgresql://musestream:musestream_dev@localhost:5432/musestream"' >> .env
echo 'DIRECT_DATABASE_URL="postgresql://musestream:musestream_dev@localhost:5432/musestream"' >> .env

# 4. Generate Prisma client
npm run db:generate

# 5. Apply all migrations
npm run db:migrate

# 6. Seed with 3 museums (AIC, Met, Rijksmuseum), 60+ objects, 3 sample tours
npm run db:seed

# 7. Verify everything works
npm run db:health
```

**Expected output from seed:**
```
  Museums:     3
  Galleries:   18
  Objects:     61
  Tours:       3
  Tour stops:  16
```

**Expected output from health check:**
```
  ✅ RESULT: HEALTHY — All checks passed
```

### What Gets Seeded

| Museum | Galleries | Objects | Tour Stops |
|--------|-----------|---------|------------|
| Art Institute of Chicago | 6 | 21 | 6 |
| The Metropolitan Museum of Art | 7 | 20 | 5 |
| Rijksmuseum, Amsterdam | 5 | 20 | 5 |

Each museum includes:
- Real gallery names and numbers from the actual museum
- Real artworks with titles, artists, dates, descriptions, and significance
- One complete sample tour with human-like spoken narration (AGENTS.md compliant)
- Data provenance marked as `Museum-Verified` with source URLs

---

## Health Checks

The health check script (`scripts/db-health-check.ts`) verifies 4 categories:

```bash
npm run db:health
```

### Check Categories

| # | Category | What It Verifies |
|---|----------|-----------------|
| 1 | **Connectivity** | Primary connection, latency, PostgreSQL version |
| 2 | **Migration status** | All migrations applied, none pending, schema in sync |
| 3 | **Seed data** | 3 required museums, ≥20 objects each, sample tours present |
| 4 | **Index health** | Sequential scan ratio, dead tuple count, index coverage |

### Exit Codes

| Code | Meaning | CI Action |
|------|---------|-----------|
| `0` | Healthy — all checks pass | Deploy |
| `1` | Degraded — warnings, still functional | Deploy with review |
| `2` | Unhealthy — critical failures | Block deployment |

---

## CI/CD Integration

The `db-integration` job in `.github/workflows/ci.yml` proves the database setup is reproducible from scratch on every PR:

```yaml
# What the CI job does:
1. Spins up PostgreSQL 16 via GitHub Actions service container
2. Installs dependencies + generates Prisma client
3. Runs `prisma migrate deploy` (applies all migrations)
4. Runs `npm run db:seed` (seeds 3 museums, 60+ objects, 3 tours)
5. Runs `npm run db:health` (verifies connectivity + migrations + seed data + indexes)
6. Verifies exact data counts (≥3 museums, ≥60 objects, ≥3 tours, ≥15 stops)
```

This means **every deployment is guaranteed to work with a fresh database**.

---

## Overview

This migration moves MuseStream from SQLite (via libsql/Turso) to PostgreSQL 16 with:

- **PgBouncer** connection pooling for horizontal scaling
- **Read replicas** for analytics separation
- **Native JSON** columns (JSONB) replacing JSON-as-string
- **Production indexes** optimized for sub-50ms queries
- **Automated retry logic** for pool exhaustion resilience
- **Full rollback capability** at every stage

### What Changed

| Component | Before (SQLite) | After (PostgreSQL) |
|-----------|-----------------|-------------------|
| Database | SQLite via libsql | PostgreSQL 16 |
| Adapter | `@prisma/adapter-libsql` | Native Prisma PostgreSQL |
| Connection | File-based | TCP via PgBouncer pool |
| JSON fields | `String` + `JSON.parse()` | Native `Json` (JSONB) |
| Timestamps | `DATETIME` | `TIMESTAMPTZ` |
| Pooling | None | PgBouncer (transaction mode) |
| Read scale | None | Read replica support |

---

## Architecture Changes

```
┌──────────────┐
│   Next.js    │
│  App Server  │
│              │
│ ┌──────────┐ │     ┌───────────┐     ┌──────────────┐
│ │  Prisma  │─┼────▶│ PgBouncer │────▶│  PostgreSQL   │
│ │ (primary)│ │     │  :6432    │     │  (primary)    │
│ └──────────┘ │     └───────────┘     │  :5432        │
│              │                       └──────┬───────┘
│ ┌──────────┐ │                              │ WAL
│ │  Prisma  │─┼──────────────────────▶┌──────▼───────┐
│ │  (read)  │ │                       │  PostgreSQL   │
│ └──────────┘ │                       │  (replica)    │
└──────────────┘                       │  :5433        │
                                       └──────────────┘
```

---

## Prerequisites

- **PostgreSQL 16+** (or managed: AWS RDS, Supabase, Neon, etc.)
- **Docker & Docker Compose** (for local development)
- **Node.js 20+** and **npm**
- **pg_dump / pg_restore** (for backup/restore operations)

---

## Development Setup

### 1. Start the Database Infrastructure

```bash
# Start PostgreSQL + PgBouncer
docker compose up -d postgres pgbouncer

# Verify containers are healthy
docker compose ps
```

### 2. Set Environment Variables

Create/update `.env`:

```env
# Primary database (through PgBouncer)
DATABASE_URL="postgresql://musestream:musestream_dev@localhost:6432/musestream"

# Direct connection (for migrations — bypasses PgBouncer)
DIRECT_DATABASE_URL="postgresql://musestream:musestream_dev@localhost:5432/musestream"

# Optional: Read replica
# READ_DATABASE_URL="postgresql://musestream:musestream_dev@localhost:5433/musestream"

# Pool tuning
DATABASE_POOL_SIZE=10
DATABASE_TIMEOUT_MS=5000
```

> **Important**: Prisma migrations must connect directly to PostgreSQL (port 5432), not through PgBouncer (port 6432). PgBouncer's transaction pooling mode doesn't support the advisory locks that Prisma uses during migrations.

### 3. Run Migrations

```bash
# Generate Prisma client
npm run db:generate

# Apply all committed migrations
npm run db:migrate

# Verify migration status
npm run db:migrate:status
```

### 4. Seed the Database

```bash
# Populate with 3 museums, 60+ real objects, 3 sample tours
npm run db:seed
```

The seed script is **idempotent** — it uses upserts, so running it multiple times is safe.

### 5. Verify Setup

```bash
# Run the health check
npm run db:health

# (Optional) Browse data in Prisma Studio
npm run db:studio
```

### 6. Start the Application

```bash
npm run dev
```

---

## Database Seeding

### Seed Script Location

`prisma/seed.ts` — run with `npm run db:seed`.

### What Gets Created

**3 Museums with real data:**

1. **Art Institute of Chicago (AIC)**
   - 6 galleries (Impressionism, Medieval, American Art, Modern, Photography, Arms & Armor)
   - 21 exhibits (Seurat's *Grande Jatte*, Hopper's *Nighthawks*, Van Gogh's *Bedroom*, etc.)
   - 1 sample tour: "AIC Highlights" (6 stops, 60 min)

2. **The Metropolitan Museum of Art (Met)**
   - 7 galleries (European Paintings, Egyptian Art, Arms & Armor, American Wing, Temple of Dendur, Asian Art, Greek & Roman)
   - 20 exhibits (Temple of Dendur, *Washington Crossing the Delaware*, Vermeer's *Water Pitcher*, etc.)
   - 1 sample tour: "Met Essentials" (5 stops, 60 min)

3. **Rijksmuseum (Rijks)**
   - 5 galleries (Gallery of Honour, Night Watch Gallery, Portrait Gallery, Delftware, Asian Pavilion)
   - 20 exhibits (Rembrandt's *Night Watch*, Vermeer's *Milkmaid*, *The Jewish Bride*, etc.)
   - 1 sample tour: "Dutch Golden Age" (5 stops, 45 min)

### Narration Quality

All sample tour narration follows AGENTS.md policies:
- **First-person guide voice**: "Stand with me here...", "Notice how..."
- **Gallery narration policy**: Object-first, not gallery-number-first
- **Intentional silence**: At least one "Let's stop talking" moment per tour
- **Conflict requirement**: Scholarly disagreements and historical tensions included
- **Tour closing policy**: Reflection + present-day connection + human thank-you

### Re-seeding

The script is idempotent:
- Museums and galleries use `upsert` (safe to re-run)
- Tour stops are deleted and recreated (to handle order changes)
- Content versions are upserted

```bash
# Safe to run multiple times
npm run db:seed

# To start completely fresh
npm run db:migrate:reset   # WARNING: drops all data
npm run db:seed
```

---

## Data Migration from SQLite

If you have existing data in SQLite that needs to be preserved:

### Step 1: Export from SQLite

```bash
# Using the existing SQLite database
sqlite3 prisma/dev.db ".dump" > sqlite_dump.sql
```

### Step 2: Transform SQL

SQLite and PostgreSQL have syntax differences. Key transformations:

```bash
# Convert SQLite dump to PostgreSQL-compatible SQL
sed -i '' \
  -e 's/INTEGER PRIMARY KEY AUTOINCREMENT/SERIAL PRIMARY KEY/g' \
  -e 's/DATETIME/TIMESTAMPTZ/g' \
  -e "s/datetime('now')/CURRENT_TIMESTAMP/g" \
  -e 's/\\"//g' \
  sqlite_dump.sql
```

### Step 3: Transform JSON Fields

Fields that changed from String to native JSON need conversion:

| Table | Field | Before | After |
|-------|-------|--------|-------|
| Museum | openingHours | `String` (JSON string) | `Json` (JSONB) |
| Gallery | nearbyGalleries | `String` (JSON string) | `Json` (JSONB) |
| QrAnchor | nearbyGalleries | `String` (JSON string) | `Json` (JSONB) |
| QrAnchor | directions | `String` (JSON string) | `Json` (JSONB) |
| VisitPlan | preferences | `String` (JSON string) | `Json` (JSONB) |
| VisitPlanStop | provenanceSources | `String` (JSON string) | `Json` (JSONB) |
| VisitorPreferences | topics | `String` (JSON string) | `Json` (JSONB) |
| VisitorPreferences | interests | `String` (JSON string) | `Json` (JSONB) |
| VisitorPreferences | skippedTopics | `String` (JSON string) | `Json` (JSONB) |
| VisitBehavior | metadata | `String` (JSON string) | `Json` (JSONB) |

For each field, the migration converts `'"[1,2,3]"'` → `'[1,2,3]'::jsonb`.

### Step 4: Import Script

```bash
# Create the schema first (via Prisma)
npm run db:migrate

# Import data (skip the CREATE TABLE statements from dump)
grep -v "^CREATE TABLE" sqlite_dump.sql | \
  grep -v "^CREATE INDEX" | \
  psql $DIRECT_DATABASE_URL
```

### Step 5: Verify Data Integrity

```bash
# Run health check
npm run db:health

# Spot-check record counts
psql $DIRECT_DATABASE_URL -c "
  SELECT 'Museum' as tbl, count(*) FROM \"Museum\"
  UNION ALL SELECT 'Gallery', count(*) FROM \"Gallery\"
  UNION ALL SELECT 'MuseumObject', count(*) FROM \"MuseumObject\"
  UNION ALL SELECT 'VisitPlan', count(*) FROM \"VisitPlan\"
  UNION ALL SELECT 'VisitSession', count(*) FROM \"VisitSession\"
  ORDER BY tbl;
"
```

---

## Production Deployment — Zero Downtime

### Overview

The zero-downtime strategy uses a **blue-green** approach:

```
Phase 1: Provision new PostgreSQL alongside existing SQLite
Phase 2: Migrate data in background
Phase 3: Switch traffic to PostgreSQL (atomic)
Phase 4: Monitor and verify
Phase 5: Decommission SQLite
```

### Phase 1: Provision PostgreSQL

```bash
# On your cloud provider, create:
# 1. PostgreSQL 16 instance (primary)
# 2. PgBouncer or use managed pooling (e.g., Supabase/Neon built-in)
# 3. (Optional) Read replica

# Apply schema
DATABASE_URL="postgresql://..." npx prisma migrate deploy
```

### Phase 2: Data Migration (Background)

Run data migration while the old app is still serving traffic on SQLite:

```bash
# 1. Create backup of current SQLite
cp prisma/dev.db prisma/dev.db.backup

# 2. Export data
sqlite3 prisma/dev.db ".mode csv" ".headers on" \
  ".output /tmp/museums.csv" "SELECT * FROM Museum;"
# Repeat for each table...

# 3. Import into PostgreSQL
# Use COPY for speed:
psql $DIRECT_DATABASE_URL -c "\COPY \"Museum\" FROM '/tmp/museums.csv' CSV HEADER"
```

### Phase 3: Traffic Switch (Atomic)

```bash
# 1. Deploy new app version with PostgreSQL config
#    - Update DATABASE_URL in production secrets
#    - Deploy new container/serverless function

# 2. For managed platforms (Vercel, Railway, etc.):
#    - Update environment variables
#    - Redeploy

# 3. For Kubernetes:
#    - Rolling update with new env vars
#    - readinessProbe ensures only healthy pods receive traffic
```

### Phase 4: Monitor

```bash
# Run health check immediately after switch
npm run db:health

# Watch error rates for 30 minutes
# Check:
# - API response times (should improve)
# - Error rates (should be ~0%)
# - Database connection count (should be within pool limits)
```

### Phase 5: Decommission

After 48 hours with no issues:

```bash
# Remove SQLite file
rm prisma/dev.db

# Remove old dependencies (already done in package.json)
npm install

# Clean up old SQLite migration files (optional)
# Keep them for git history, but they won't be used
```

---

## Connection Pooling (PgBouncer)

### Configuration

PgBouncer is configured in `infra/pgbouncer/pgbouncer.ini`:

| Setting | Value | Rationale |
|---------|-------|-----------|
| `pool_mode` | `transaction` | Required for Prisma (per-transaction pooling) |
| `max_client_conn` | 200 | Total app connections accepted |
| `default_pool_size` | 20 | Actual PostgreSQL connections |
| `reserve_pool_size` | 5 | Burst capacity |
| `query_wait_timeout` | 10s | Max wait for a connection |

### How It Works

1. **App connects to PgBouncer** (port 6432)
2. PgBouncer assigns a PostgreSQL connection **per transaction**
3. Connection returns to pool after transaction completes
4. If pool is full, requests queue for up to `query_wait_timeout`
5. If timeout exceeded, error is returned (handled by `withRetry()`)

### Sizing Guide

```
max_client_conn = (app_replicas × prisma_pool_size) + overhead
default_pool_size = PostgreSQL max_connections × 0.8 / databases
```

For 3 app replicas with pool_size=10:
- `max_client_conn` = 3 × 10 + 20 = 50 (minimum)
- `default_pool_size` = 100 × 0.8 / 1 = 80 (maximum)

---

## Read Replicas

### Setup

1. Configure streaming replication (or use managed replica)
2. Set `READ_DATABASE_URL` in your environment
3. The app automatically routes analytics queries to the replica

### Usage in Code

```typescript
import { prisma, prismaRead } from "@/lib/db";

// Writes → primary
await prisma.visitSession.update({ ... });

// Heavy reads → replica
const stats = await prismaRead.visitBehavior.groupBy({ ... });
```

### When to Use Read Replica

- Dashboard analytics
- Reporting queries
- Search/browse that doesn't need write-after-read consistency
- Background aggregation jobs

### When NOT to Use

- Anything after a write that needs the written data
- Session validation (could be stale by ~100ms)
- Real-time counters

---

## Performance Tuning

### Index Strategy

The schema includes composite indexes for all hot paths:

| Hot Path | Index | Expected Performance |
|----------|-------|---------------------|
| Find active session for visitor | `(visitorId, status)` | < 1ms |
| Museum lookup by slug | `(externalId)` UNIQUE | < 1ms |
| On-view objects for museum | `(museumId, isOnView)` | < 5ms |
| Gallery objects on floor | `(museumId, galleryId, isOnView)` | < 5ms |
| Session cleanup (stale) | `(status, lastActiveAt)` | < 10ms |
| Behavior analysis | `(visitorId, behaviorType)` | < 10ms |

### PostgreSQL Tuning

Key settings in `infra/postgres/postgresql.conf`:

```
shared_buffers = 2GB          # 25% of RAM
effective_cache_size = 6GB    # 75% of RAM
work_mem = 16MB               # Per-sort memory
random_page_cost = 1.1        # SSD-tuned
statement_timeout = 30000     # 30s safety net
log_min_duration_statement = 50  # Log slow queries
```

### Query Performance Monitoring

```bash
# Run the health check
npm run db:health

# In code: explain a slow query
import { explainQuery } from "@/lib/db-monitor";

const result = await explainQuery(
  `SELECT * FROM "MuseumObject" WHERE "museumId" = $1 AND "isOnView" = true`,
  ["aic"]
);
console.log(result.executionTimeMs); // Should be < 50ms
console.log(result.warnings);        // Any seq scans?
```

---

## Monitoring & Alerting

### Health Check Endpoint

```bash
# Programmatic health check
npm run db:health

# Returns exit code:
# 0 = healthy
# 1 = degraded (warnings)
# 2 = unhealthy (critical)
```

### Key Metrics to Monitor

| Metric | Healthy | Warning | Critical |
|--------|---------|---------|----------|
| Primary latency | < 5ms | 5-20ms | > 20ms |
| Pool utilization | < 60% | 60-80% | > 80% |
| Slow queries (>50ms) | 0 | 1-5 | > 5 |
| Dead tuples ratio | < 5% | 5-10% | > 10% |
| Seq scan on large tables | 0 | 1-3 | > 3 |

### Recommended Monitoring Stack

- **pg_stat_statements**: Built-in query performance (enabled in config)
- **pgwatch2** or **Grafana + PostgreSQL datasource**: Dashboards
- **PgBouncer SHOW STATS**: Connection pool metrics
- **Application-level**: `npm run db:health` in cron/CI

---

## Rollback Procedures

### Level 1: Rollback Last Migration

```bash
./scripts/db-rollback.sh
```

This uses the `down.sql` file to reverse the last migration.

### Level 2: Rollback to Specific Migration

```bash
./scripts/db-rollback.sh --to "20260211000000_migrate_to_postgresql"
```

### Level 3: Full Database Restore

```bash
# Create backup before any migration
./scripts/db-rollback.sh --backup

# Restore from backup
./scripts/db-rollback.sh --restore backups/musestream_20260211_120000.sql.gz
```

### Level 4: Emergency — Switch Back to SQLite

If PostgreSQL has catastrophic issues:

1. Revert the git branch to pre-migration code
2. Deploy the SQLite version
3. Restore SQLite from backup: `cp prisma/dev.db.backup prisma/dev.db`

---

## Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string (via PgBouncer) |
| `DIRECT_DATABASE_URL` | For migrations | — | Direct PostgreSQL connection (bypasses PgBouncer) |
| `READ_DATABASE_URL` | No | Falls back to `DATABASE_URL` | Read replica connection string |
| `DATABASE_POOL_SIZE` | No | `10` | Prisma connection pool size |
| `DATABASE_TIMEOUT_MS` | No | `5000` | Connection timeout (ms) |
| `DATABASE_QUERY_TIMEOUT_MS` | No | `10000` | Query timeout (ms) |
| `POSTGRES_PASSWORD` | Docker only | `musestream_dev` | Docker Compose PG password |

### Connection String Format

```
postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public&connection_limit=10&pool_timeout=5
```

**Via PgBouncer** (application traffic):
```
postgresql://musestream:password@pgbouncer-host:6432/musestream?pgbouncer=true
```

**Direct** (migrations only):
```
postgresql://musestream:password@postgres-host:5432/musestream
```

---

## Troubleshooting

### "Timed out fetching a new connection from the pool" (P2024)

**Cause**: All connections are in use.

**Fix**:
1. The app automatically retries 3 times with backoff
2. Increase `DATABASE_POOL_SIZE` or PgBouncer `default_pool_size`
3. Check for long-running queries: `npm run db:health`
4. Look for connection leaks (missing `$disconnect()`)

### "Can't reach database server" (P1001)

**Cause**: Network issue or database is down.

**Fix**:
1. Check `docker compose ps` — is PostgreSQL healthy?
2. Verify `DATABASE_URL` is correct
3. Check firewall/security group rules
4. Verify PgBouncer is running: `docker compose logs pgbouncer`

### Prisma migration fails with "migration lock"

**Cause**: PgBouncer's transaction mode doesn't support advisory locks.

**Fix**: Use `DIRECT_DATABASE_URL` for migrations:
```bash
DATABASE_URL=$DIRECT_DATABASE_URL npx prisma migrate deploy
```

### JSON fields return strings instead of objects

**Cause**: Code still using `JSON.parse()` on native JSON fields.

**Fix**: Native JSON fields from PostgreSQL are already parsed. Remove `JSON.parse()` / `safeJsonParse()` calls and cast directly:
```typescript
// Before (SQLite)
const topics = JSON.parse(prefs.topics);

// After (PostgreSQL)
const topics = prefs.topics as string[];
```

### Performance regression after migration

**Diagnose**:
```bash
# Check for missing indexes
npm run db:health

# Explain specific slow queries
import { explainQuery } from "@/lib/db-monitor";
const result = await explainQuery("SELECT ...");
console.log(result.warnings);
```

**Common causes**:
1. Statistics not up to date: `ANALYZE;`
2. Planner choosing wrong plan: Check `random_page_cost` setting
3. Missing index: Add via `prisma migrate dev`
