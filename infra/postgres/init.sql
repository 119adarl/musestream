-- =============================================================================
-- PostgreSQL Initialization Script — MuseStream
-- =============================================================================
-- Runs once when the PostgreSQL container is first created.
-- Sets up extensions, roles, and monitoring.

-- ─── Extensions ───
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
CREATE EXTENSION IF NOT EXISTS pg_trgm;          -- Trigram text search (fuzzy matching)
CREATE EXTENSION IF NOT EXISTS btree_gist;       -- GiST index support for exclusion constraints

-- ─── Monitoring Role ───
-- Read-only role for monitoring tools (Grafana, pgwatch2, etc.)
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'musestream_monitor') THEN
    CREATE ROLE musestream_monitor WITH LOGIN PASSWORD 'CHANGE_ME_IN_PRODUCTION';
  END IF;
END
$$;

GRANT pg_read_all_stats TO musestream_monitor;
GRANT USAGE ON SCHEMA public TO musestream_monitor;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO musestream_monitor;

-- ─── Application Role ───
-- The main application role (already created by POSTGRES_USER env var)
-- Grant additional privileges if needed
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'musestream_readonly') THEN
    CREATE ROLE musestream_readonly WITH LOGIN PASSWORD 'CHANGE_ME_IN_PRODUCTION';
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO musestream_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO musestream_readonly;

-- ─── Performance: Set default statement timeout ───
ALTER DATABASE musestream SET statement_timeout = '30s';
ALTER DATABASE musestream SET idle_in_transaction_session_timeout = '60s';

-- ─── Performance: Enable JIT for complex queries ───
ALTER DATABASE musestream SET jit = on;
ALTER DATABASE musestream SET jit_above_cost = 100000;
