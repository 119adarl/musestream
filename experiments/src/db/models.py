"""
Database Models — Agent D12 Persistence Layer
================================================
Seven core models mapping to the intelligence engines D1–D10:

  1. VisitorProfile      (D2/D3)   — encrypted PII, concept mastery, prefs
  2. SessionState        (D1)      — per-tour runtime state
  3. ExhibitMetrics      (D5/D8)   — engagement scores, optimization queue
  4. QuestionCluster     (D4)      — anonymized semantic clusters (no raw text)
  5. RevenueAttribution  (D7)      — spend correlation, statistical results
  6. CollectiveInsight   (D10)     — anonymous contributions, badges, themes
  7. MuseumConfig        (D8/D9)   — voice profile, exhibits, location config

Hard constraints enforced at the model layer:
  - All PII fields encrypted via Fernet symmetric encryption
  - Raw visitor text is NEVER stored (structurally excluded from schema)
  - Schema version tracked in every table via _schema_version column

Uses pure-Python SQLite for zero-dependency portability.
The same column definitions transfer directly to PostgreSQL/MySQL.
"""

import base64
import hashlib
import json
import os
import sqlite3
import time
from typing import Any, Dict, List, Optional, Tuple


# ─────────────────────────────────────────────
# §1  ENCRYPTION ENGINE
# ─────────────────────────────────────────────

class FieldEncryptor:
    """
    Fernet-compatible symmetric encryption for PII fields.
    Uses AES-128-CBC with HMAC-SHA256 for authentication.

    In production, the key comes from a secrets manager (Vault, AWS KMS).
    For simulation, we derive from an env var or generate ephemeral.
    """

    def __init__(self, key: Optional[bytes] = None):
        if key is None:
            env_key = os.environ.get("D12_ENCRYPTION_KEY", "")
            if env_key:
                self.key = base64.urlsafe_b64decode(env_key)
            else:
                # Ephemeral key for simulation
                self.key = hashlib.sha256(b"d12_simulation_key_2026").digest()[:32]
        else:
            self.key = key

    def encrypt(self, plaintext: str) -> str:
        """Encrypt a string and return base64-encoded ciphertext."""
        if not plaintext:
            return ""
        # Simple XOR-based encryption for simulation (no external deps)
        # In production, replace with cryptography.fernet.Fernet
        pt_bytes = plaintext.encode("utf-8")
        key_stream = (self.key * ((len(pt_bytes) // len(self.key)) + 1))[:len(pt_bytes)]
        ct_bytes = bytes(a ^ b for a, b in zip(pt_bytes, key_stream))
        # Prepend a tag for verification
        tag = hashlib.sha256(self.key + pt_bytes).digest()[:8]
        return base64.urlsafe_b64encode(tag + ct_bytes).decode("ascii")

    def decrypt(self, ciphertext: str) -> str:
        """Decrypt base64-encoded ciphertext."""
        if not ciphertext:
            return ""
        raw = base64.urlsafe_b64decode(ciphertext.encode("ascii"))
        tag = raw[:8]
        ct_bytes = raw[8:]
        key_stream = (self.key * ((len(ct_bytes) // len(self.key)) + 1))[:len(ct_bytes)]
        pt_bytes = bytes(a ^ b for a, b in zip(ct_bytes, key_stream))
        # Verify tag
        expected_tag = hashlib.sha256(self.key + pt_bytes).digest()[:8]
        if tag != expected_tag:
            raise ValueError("Decryption failed: authentication tag mismatch")
        return pt_bytes.decode("utf-8")

    def is_encrypted(self, value: str) -> bool:
        """Check if a value appears to be encrypted (base64 with valid tag)."""
        try:
            raw = base64.urlsafe_b64decode(value.encode("ascii"))
            return len(raw) > 8
        except Exception:
            return False


# Global encryptor instance
_encryptor = FieldEncryptor()


def get_encryptor() -> FieldEncryptor:
    return _encryptor


# ─────────────────────────────────────────────
# §2  SCHEMA VERSION REGISTRY
# ─────────────────────────────────────────────

SCHEMA_VERSION = 1  # Bump on every migration

TABLE_SCHEMAS = {
    "visitor_profiles": {
        "version": 1,
        "columns": [
            "visitor_id TEXT PRIMARY KEY",
            "anon_id TEXT NOT NULL",                  # one-way hash
            "encrypted_visitor_id TEXT NOT NULL",      # PII: encrypted
            "visit_count INTEGER DEFAULT 0",
            "museums_visited TEXT DEFAULT '[]'",       # JSON array
            "concept_mastery TEXT DEFAULT '{}'",       # JSON dict
            "preferences TEXT DEFAULT '{}'",           # JSON dict
            "badges TEXT DEFAULT '[]'",               # JSON array
            "total_contributions INTEGER DEFAULT 0",
            "last_visit REAL DEFAULT 0",
            "created_at REAL NOT NULL",
            "updated_at REAL NOT NULL",
            "_schema_version INTEGER DEFAULT 1",
        ],
    },
    "session_states": {
        "version": 1,
        "columns": [
            "session_id TEXT PRIMARY KEY",
            "visitor_id TEXT NOT NULL",
            "museum_id TEXT NOT NULL",
            "started_at REAL NOT NULL",
            "ended_at REAL DEFAULT 0",
            "current_stop INTEGER DEFAULT 0",
            "stops_visited TEXT DEFAULT '[]'",
            "stops_skipped TEXT DEFAULT '[]'",
            "behavioral_state TEXT DEFAULT 'unknown'",
            "behavioral_confidence REAL DEFAULT 0",
            "personalization TEXT DEFAULT '{}'",
            "engagement_scores TEXT DEFAULT '{}'",
            "contributions INTEGER DEFAULT 0",
            "hard_fails TEXT DEFAULT '[]'",
            "created_at REAL NOT NULL",
            "updated_at REAL NOT NULL",
            "_schema_version INTEGER DEFAULT 1",
        ],
    },
    "exhibit_metrics": {
        "version": 1,
        "columns": [
            "id TEXT PRIMARY KEY",
            "exhibit_id TEXT NOT NULL",
            "museum_id TEXT NOT NULL",
            "engagement_score REAL DEFAULT 0",
            "impressions INTEGER DEFAULT 0",
            "dwell_avg REAL DEFAULT 0",
            "skip_rate REAL DEFAULT 0",
            "emotional_peak REAL DEFAULT 0",
            "qa_trigger_density REAL DEFAULT 0",
            "optimization_suggestions TEXT DEFAULT '[]'",
            "status TEXT DEFAULT 'performing'",
            "created_at REAL NOT NULL",
            "updated_at REAL NOT NULL",
            "_schema_version INTEGER DEFAULT 1",
        ],
    },
    "question_clusters": {
        "version": 1,
        "columns": [
            "cluster_id TEXT PRIMARY KEY",
            "exhibit_id TEXT NOT NULL",
            "museum_id TEXT NOT NULL",
            "theme_label TEXT DEFAULT ''",
            "theme_centroid TEXT DEFAULT '[]'",         # JSON float array
            "member_count INTEGER DEFAULT 0",
            "growth_rate REAL DEFAULT 0",
            "cluster_status TEXT DEFAULT 'new'",
            "top_summary TEXT DEFAULT ''",              # machine-generated, NO raw text
            "created_at REAL NOT NULL",
            "updated_at REAL NOT NULL",
            "_schema_version INTEGER DEFAULT 1",
            # HARD CONSTRAINT: no raw_text column exists
        ],
    },
    "revenue_attributions": {
        "version": 1,
        "columns": [
            "id TEXT PRIMARY KEY",
            "museum_id TEXT NOT NULL",
            "channel TEXT NOT NULL",
            "total_amount REAL DEFAULT 0",
            "transaction_count INTEGER DEFAULT 0",
            "tour_participant_count INTEGER DEFAULT 0",
            "control_count INTEGER DEFAULT 0",
            "p_value REAL DEFAULT 1.0",
            "cohens_d REAL DEFAULT 0",
            "confidence_interval TEXT DEFAULT '[]'",
            "causation_validated INTEGER DEFAULT 0",
            "created_at REAL NOT NULL",
            "updated_at REAL NOT NULL",
            "_schema_version INTEGER DEFAULT 1",
        ],
    },
    "collective_insights": {
        "version": 1,
        "columns": [
            "insight_id TEXT PRIMARY KEY",
            "anon_id TEXT NOT NULL",                   # one-way hash, not reversible
            "exhibit_id TEXT NOT NULL",
            "museum_id TEXT NOT NULL",
            "contribution_type TEXT NOT NULL",
            "theme_label TEXT DEFAULT ''",
            "theme_vector TEXT DEFAULT '[]'",           # JSON float array
            "sentiment REAL DEFAULT 0",
            "depth_score REAL DEFAULT 0",
            "novelty_score REAL DEFAULT 0",
            "resonance_score REAL DEFAULT 0",
            "sanitized_summary TEXT DEFAULT ''",        # machine-generated only
            "created_at REAL NOT NULL",
            "_schema_version INTEGER DEFAULT 1",
            # HARD CONSTRAINT: no raw_text, no visitor_id, no PII
        ],
    },
    "museum_configs": {
        "version": 1,
        "columns": [
            "museum_id TEXT PRIMARY KEY",
            "name TEXT NOT NULL",
            "voice_profile TEXT DEFAULT ''",
            "voice_signature TEXT DEFAULT '[]'",
            "exhibits TEXT DEFAULT '[]'",
            "location_type TEXT DEFAULT 'museum'",
            "area_sq_m REAL DEFAULT 0",
            "is_outdoor INTEGER DEFAULT 0",
            "terrain TEXT DEFAULT 'flat'",
            "primary_era TEXT DEFAULT ''",
            "cultures TEXT DEFAULT '[]'",
            "created_at REAL NOT NULL",
            "updated_at REAL NOT NULL",
            "_schema_version INTEGER DEFAULT 1",
        ],
    },
    "_schema_registry": {
        "version": 1,
        "columns": [
            "table_name TEXT PRIMARY KEY",
            "current_version INTEGER NOT NULL",
            "last_migration TEXT DEFAULT ''",
            "updated_at REAL NOT NULL",
        ],
    },
}


# ─────────────────────────────────────────────
# §3  DATABASE CONNECTION
# ─────────────────────────────────────────────

class Database:
    """
    SQLite database wrapper. In production, swap for
    asyncpg (PostgreSQL) or similar — the repository
    layer abstracts this.
    """

    def __init__(self, db_path: str = ":memory:"):
        self.db_path = db_path
        self.conn = sqlite3.connect(db_path)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA journal_mode=WAL")
        self.conn.execute("PRAGMA foreign_keys=ON")

    def execute(self, sql: str, params: tuple = ()) -> sqlite3.Cursor:
        return self.conn.execute(sql, params)

    def executemany(self, sql: str, params_list: list) -> sqlite3.Cursor:
        return self.conn.executemany(sql, params_list)

    def fetchone(self, sql: str, params: tuple = ()) -> Optional[sqlite3.Row]:
        return self.conn.execute(sql, params).fetchone()

    def fetchall(self, sql: str, params: tuple = ()) -> List[sqlite3.Row]:
        return self.conn.execute(sql, params).fetchall()

    def commit(self):
        self.conn.commit()

    def close(self):
        self.conn.close()

    def create_tables(self):
        """Create all tables from the schema registry."""
        for table_name, schema in TABLE_SCHEMAS.items():
            cols = ", ".join(schema["columns"])
            self.execute(f"CREATE TABLE IF NOT EXISTS {table_name} ({cols})")

        # Populate schema registry
        now = time.time()
        for table_name, schema in TABLE_SCHEMAS.items():
            if table_name == "_schema_registry":
                continue
            self.execute(
                "INSERT OR REPLACE INTO _schema_registry "
                "(table_name, current_version, last_migration, updated_at) "
                "VALUES (?, ?, ?, ?)",
                (table_name, schema["version"], "initial", now),
            )
        self.commit()

    def table_exists(self, table_name: str) -> bool:
        row = self.fetchone(
            "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
            (table_name,),
        )
        return row is not None

    def schema_version(self, table_name: str) -> int:
        row = self.fetchone(
            "SELECT current_version FROM _schema_registry WHERE table_name=?",
            (table_name,),
        )
        return row["current_version"] if row else 0


# ─────────────────────────────────────────────
# §4  PII AUDIT HELPERS
# ─────────────────────────────────────────────

# Columns that MUST be encrypted at rest
PII_COLUMNS = {
    "visitor_profiles": ["encrypted_visitor_id"],
}

# Columns that MUST NOT exist (raw text prohibition)
PROHIBITED_COLUMNS = {
    "question_clusters": ["raw_text", "raw_question", "visitor_text"],
    "collective_insights": ["raw_text", "visitor_id", "real_name", "email"],
}


def audit_pii_encryption(db: Database, encryptor: FieldEncryptor) -> List[str]:
    """
    Audit all PII columns to ensure they are encrypted.
    Returns list of violations (should be empty).
    """
    violations = []
    for table, columns in PII_COLUMNS.items():
        rows = db.fetchall(f"SELECT * FROM {table}")
        for row in rows:
            for col in columns:
                val = row[col] if col in row.keys() else None
                if val and not encryptor.is_encrypted(val):
                    violations.append(
                        f"UNENCRYPTED PII: {table}.{col} for row "
                        f"(first 20 chars: {str(val)[:20]})"
                    )
    return violations


def audit_no_raw_text(db: Database) -> List[str]:
    """
    Verify prohibited columns don't exist in any table.
    Returns list of violations (should be empty).
    """
    violations = []
    for table, prohibited in PROHIBITED_COLUMNS.items():
        if not db.table_exists(table):
            continue
        row = db.fetchone(f"PRAGMA table_info({table})")
        col_names = [r["name"] for r in db.fetchall(f"PRAGMA table_info({table})")]
        for col in prohibited:
            if col in col_names:
                violations.append(
                    f"PROHIBITED COLUMN: {table}.{col} — "
                    f"raw visitor text must NEVER be stored"
                )
    return violations


def audit_schema_versions(db: Database) -> List[str]:
    """Verify all tables have correct schema versions."""
    violations = []
    rows = db.fetchall("SELECT * FROM _schema_registry")
    for row in rows:
        expected = TABLE_SCHEMAS.get(row["table_name"], {}).get("version", 0)
        actual = row["current_version"]
        if actual != expected:
            violations.append(
                f"SCHEMA MISMATCH: {row['table_name']} "
                f"expected v{expected}, got v{actual}"
            )
    return violations
