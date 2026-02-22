# ADR-012: Migration from SQLite to PostgreSQL

**Status:** Accepted  
**Date:** 2026-02-11  
**Deciders:** Engineering team  
**Source reports:** `docs/MIGRATION_POSTGRESQL.md`

## Context

The initial prototype used SQLite (via libsql/Turso) for simplicity. As the application grew to 30+ models with complex indexes, JSON fields, and concurrent access requirements, SQLite limitations became blocking:

- No native JSON type (stored as strings, requiring `JSON.parse()` everywhere).
- No connection pooling for horizontal scaling.
- Single-writer limitation prevents concurrent API requests.
- No read replicas for analytics separation.
- Advisory locks needed for Prisma migrations.

## Decision

**Migrate from SQLite to PostgreSQL 16 with PgBouncer connection pooling and optional read replicas.**

Key changes:
- **Provider:** SQLite → PostgreSQL 16.
- **JSON fields:** `String` + `JSON.parse()` → Native `Json` (JSONB) with GIN indexes.
- **Timestamps:** `DATETIME` → `TIMESTAMPTZ` (timezone-aware).
- **Connection pooling:** None → PgBouncer in transaction mode.
- **Read scale:** None → Read replica support via `prismaRead` client.
- **Infrastructure:** Docker Compose provides local dev stack (postgres + pgbouncer + optional replica).

Migration approach:
- The `20260211000000_migrate_to_postgresql` migration consolidates the full PostgreSQL schema.
- `prisma.config.ts` reads `DIRECT_DATABASE_URL` (for migrations) and `DATABASE_URL` (for application).
- A `down.sql` rollback script is provided.

## Consequences

**Positive:**
- Native JSONB with GIN indexes for fast structured queries.
- Connection pooling supports horizontal scaling.
- Read replicas offload analytics from the write path.
- Composite and partial indexes for sub-50ms query performance.
- Industry-standard database with mature tooling.

**Negative:**
- Requires Docker or managed PostgreSQL for local development (vs. SQLite's zero-config).
- More complex infrastructure (PgBouncer, pg_stat_statements, VACUUM).
- Migration process required careful JSON field conversion.
- Higher operational overhead than a file-based database.
