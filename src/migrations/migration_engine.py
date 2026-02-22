"""
Migration Engine — Versioned Schema Migrations
================================================
Lightweight migration framework (Alembic-equivalent for SQLite).
Each migration is a versioned Python dict with up/down SQL.
Migrations are applied in order and tracked in _schema_registry.
"""

import time
from typing import Dict, List, Optional, Tuple

from ..db.models import Database, TABLE_SCHEMAS


# ─────────────────────────────────────────────
# MIGRATION DEFINITIONS
# ─────────────────────────────────────────────

MIGRATIONS: List[Dict] = [
    {
        "version": 1,
        "name": "001_initial_schema",
        "description": "Create all 7 core tables + schema registry",
        "up": [
            # Tables created by Database.create_tables()
            # This migration just records the initial state
        ],
        "down": [
            "DROP TABLE IF EXISTS visitor_profiles",
            "DROP TABLE IF EXISTS session_states",
            "DROP TABLE IF EXISTS exhibit_metrics",
            "DROP TABLE IF EXISTS question_clusters",
            "DROP TABLE IF EXISTS revenue_attributions",
            "DROP TABLE IF EXISTS collective_insights",
            "DROP TABLE IF EXISTS museum_configs",
            "DROP TABLE IF EXISTS _schema_registry",
        ],
    },
    {
        "version": 2,
        "name": "002_add_indexes",
        "description": "Add performance indexes for common queries",
        "up": [
            "CREATE INDEX IF NOT EXISTS idx_sessions_museum ON session_states(museum_id)",
            "CREATE INDEX IF NOT EXISTS idx_sessions_visitor ON session_states(visitor_id)",
            "CREATE INDEX IF NOT EXISTS idx_sessions_active ON session_states(ended_at)",
            "CREATE INDEX IF NOT EXISTS idx_exhibits_museum ON exhibit_metrics(museum_id)",
            "CREATE INDEX IF NOT EXISTS idx_exhibits_score ON exhibit_metrics(engagement_score)",
            "CREATE INDEX IF NOT EXISTS idx_clusters_exhibit ON question_clusters(exhibit_id)",
            "CREATE INDEX IF NOT EXISTS idx_clusters_status ON question_clusters(cluster_status)",
            "CREATE INDEX IF NOT EXISTS idx_insights_exhibit ON collective_insights(exhibit_id)",
            "CREATE INDEX IF NOT EXISTS idx_insights_resonance ON collective_insights(resonance_score)",
            "CREATE INDEX IF NOT EXISTS idx_revenue_museum ON revenue_attributions(museum_id)",
            "CREATE INDEX IF NOT EXISTS idx_visitors_last ON visitor_profiles(last_visit)",
        ],
        "down": [
            "DROP INDEX IF EXISTS idx_sessions_museum",
            "DROP INDEX IF EXISTS idx_sessions_visitor",
            "DROP INDEX IF EXISTS idx_sessions_active",
            "DROP INDEX IF EXISTS idx_exhibits_museum",
            "DROP INDEX IF EXISTS idx_exhibits_score",
            "DROP INDEX IF EXISTS idx_clusters_exhibit",
            "DROP INDEX IF EXISTS idx_clusters_status",
            "DROP INDEX IF EXISTS idx_insights_exhibit",
            "DROP INDEX IF EXISTS idx_insights_resonance",
            "DROP INDEX IF EXISTS idx_revenue_museum",
            "DROP INDEX IF EXISTS idx_visitors_last",
        ],
    },
]


# ─────────────────────────────────────────────
# MIGRATION ENGINE
# ─────────────────────────────────────────────

class MigrationEngine:
    """
    Applies versioned migrations in order.
    Tracks applied migrations in _migration_history table.
    """

    def __init__(self, db: Database):
        self.db = db
        self._ensure_history_table()

    def _ensure_history_table(self):
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS _migration_history ("
            "version INTEGER PRIMARY KEY, "
            "name TEXT NOT NULL, "
            "applied_at REAL NOT NULL, "
            "description TEXT DEFAULT '')"
        )
        self.db.commit()

    def current_version(self) -> int:
        row = self.db.fetchone(
            "SELECT MAX(version) as v FROM _migration_history"
        )
        return row["v"] if row and row["v"] else 0

    def pending_migrations(self) -> List[Dict]:
        current = self.current_version()
        return [m for m in MIGRATIONS if m["version"] > current]

    def applied_migrations(self) -> List[Dict]:
        rows = self.db.fetchall(
            "SELECT * FROM _migration_history ORDER BY version"
        )
        return [dict(r) for r in rows]

    def migrate_up(self) -> List[str]:
        """Apply all pending migrations. Returns list of applied names."""
        applied = []
        for migration in self.pending_migrations():
            for sql in migration["up"]:
                self.db.execute(sql)
            self.db.execute(
                "INSERT INTO _migration_history (version, name, applied_at, description) "
                "VALUES (?, ?, ?, ?)",
                (migration["version"], migration["name"],
                 time.time(), migration["description"]),
            )
            self.db.commit()
            applied.append(migration["name"])
        return applied

    def migrate_down(self, target_version: int = 0) -> List[str]:
        """Rollback to a target version. Returns list of rolled-back names."""
        current = self.current_version()
        if current <= target_version:
            return []

        rolled_back = []
        for migration in reversed(MIGRATIONS):
            if migration["version"] <= target_version:
                break
            if migration["version"] > current:
                continue
            for sql in migration["down"]:
                self.db.execute(sql)
            self.db.execute(
                "DELETE FROM _migration_history WHERE version = ?",
                (migration["version"],),
            )
            self.db.commit()
            rolled_back.append(migration["name"])

        return rolled_back

    def status(self) -> Dict:
        return {
            "current_version": self.current_version(),
            "total_migrations": len(MIGRATIONS),
            "pending": len(self.pending_migrations()),
            "applied": self.applied_migrations(),
        }
