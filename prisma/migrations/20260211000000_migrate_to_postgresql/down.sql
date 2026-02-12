-- =============================================================================
-- ROLLBACK: SQLite → PostgreSQL Migration
-- =============================================================================
-- Drops all tables and indexes created by the migration.
-- WARNING: This will delete ALL data. Ensure you have a backup first.
--
-- Usage (manual):
--   psql -h HOST -U USER -d musestream -f down.sql
--
-- Usage (automated):
--   ./scripts/db-rollback.sh
-- =============================================================================

-- Drop tables in reverse dependency order
DROP TABLE IF EXISTS "VisitBehavior" CASCADE;
DROP TABLE IF EXISTS "VisitorPreferences" CASCADE;
DROP TABLE IF EXISTS "VisitSession" CASCADE;
DROP TABLE IF EXISTS "VisitPlanStop" CASCADE;
DROP TABLE IF EXISTS "VisitPlan" CASCADE;
DROP TABLE IF EXISTS "ContentVersion" CASCADE;
DROP TABLE IF EXISTS "AnchorEdge" CASCADE;
DROP TABLE IF EXISTS "QrAnchor" CASCADE;
DROP TABLE IF EXISTS "FloorplanImage" CASCADE;
DROP TABLE IF EXISTS "MuseumObject" CASCADE;
DROP TABLE IF EXISTS "Gallery" CASCADE;
DROP TABLE IF EXISTS "Museum" CASCADE;
