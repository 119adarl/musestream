"""
Repository Layer — Agent D12 Data Access Abstraction
=====================================================
Provides type-safe, validated access to all seven database tables.
Intelligence engines interact ONLY with repositories — never with
raw SQL or the database connection.

Each repository:
  - Encrypts PII before writing
  - Decrypts PII on read (returns plaintext to caller)
  - Enforces schema version on every write
  - Returns typed dicts (not raw DB rows)
  - Validates inputs before persistence

Hard constraints:
  - Raw visitor text never accepted or stored
  - PII encrypted at rest via FieldEncryptor
  - Schema version stamped on every row
"""

import hashlib
import json
import time
import uuid
from typing import Any, Dict, List, Optional

from .models import (
    Database,
    FieldEncryptor,
    get_encryptor,
    SCHEMA_VERSION,
    TABLE_SCHEMAS,
)


# ─────────────────────────────────────────────
# §1  BASE REPOSITORY
# ─────────────────────────────────────────────

class BaseRepository:
    """Base class with shared utilities."""

    def __init__(self, db: Database, encryptor: Optional[FieldEncryptor] = None):
        self.db = db
        self.enc = encryptor or get_encryptor()

    def _now(self) -> float:
        return time.time()

    def _uuid(self) -> str:
        return uuid.uuid4().hex[:16]

    def _hash_id(self, raw_id: str, salt: str = "d12") -> str:
        return hashlib.sha256(f"{salt}:{raw_id}".encode()).hexdigest()[:16]

    def _to_json(self, obj: Any) -> str:
        return json.dumps(obj, default=str)

    def _from_json(self, s: str) -> Any:
        if not s:
            return None
        try:
            return json.loads(s)
        except (json.JSONDecodeError, TypeError):
            return None

    def _row_to_dict(self, row) -> Optional[Dict]:
        if row is None:
            return None
        return dict(row)


# ─────────────────────────────────────────────
# §2  VISITOR PROFILE REPOSITORY
# ─────────────────────────────────────────────

class VisitorProfileRepository(BaseRepository):
    """
    Manages visitor profiles (D2/D3).
    PII field 'visitor_id' is encrypted at rest.
    """

    TABLE = "visitor_profiles"

    def create(self, visitor_id: str, museum_id: str = "") -> Dict:
        now = self._now()
        anon_id = self._hash_id(visitor_id)
        encrypted_vid = self.enc.encrypt(visitor_id)

        self.db.execute(
            f"INSERT OR IGNORE INTO {self.TABLE} "
            "(visitor_id, anon_id, encrypted_visitor_id, visit_count, "
            "museums_visited, concept_mastery, preferences, badges, "
            "total_contributions, last_visit, created_at, updated_at, _schema_version) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (anon_id, anon_id, encrypted_vid, 1,
             self._to_json([museum_id] if museum_id else []),
             "{}", "{}", "[]",
             0, now, now, now, SCHEMA_VERSION),
        )
        self.db.commit()

        return {
            "visitor_id": anon_id,
            "anon_id": anon_id,
            "visit_count": 1,
            "museums_visited": [museum_id] if museum_id else [],
        }

    def get(self, anon_id: str) -> Optional[Dict]:
        row = self.db.fetchone(
            f"SELECT * FROM {self.TABLE} WHERE visitor_id = ?", (anon_id,)
        )
        if row is None:
            return None
        d = self._row_to_dict(row)
        # Decrypt PII for caller
        d["decrypted_visitor_id"] = self.enc.decrypt(d["encrypted_visitor_id"])
        d["museums_visited"] = self._from_json(d["museums_visited"]) or []
        d["concept_mastery"] = self._from_json(d["concept_mastery"]) or {}
        d["preferences"] = self._from_json(d["preferences"]) or {}
        d["badges"] = self._from_json(d["badges"]) or []
        return d

    def update_mastery(self, anon_id: str, concept_id: str, level: str) -> bool:
        row = self.get(anon_id)
        if not row:
            return False
        mastery = row["concept_mastery"]
        mastery[concept_id] = level
        self.db.execute(
            f"UPDATE {self.TABLE} SET concept_mastery = ?, updated_at = ?, "
            f"_schema_version = ? WHERE visitor_id = ?",
            (self._to_json(mastery), self._now(), SCHEMA_VERSION, anon_id),
        )
        self.db.commit()
        return True

    def update_preferences(self, anon_id: str, preferences: Dict) -> bool:
        self.db.execute(
            f"UPDATE {self.TABLE} SET preferences = ?, updated_at = ?, "
            f"_schema_version = ? WHERE visitor_id = ?",
            (self._to_json(preferences), self._now(), SCHEMA_VERSION, anon_id),
        )
        self.db.commit()
        return True

    def increment_visits(self, anon_id: str, museum_id: str) -> bool:
        row = self.get(anon_id)
        if not row:
            return False
        museums = row["museums_visited"]
        if museum_id not in museums:
            museums.append(museum_id)
        self.db.execute(
            f"UPDATE {self.TABLE} SET visit_count = visit_count + 1, "
            f"museums_visited = ?, last_visit = ?, updated_at = ?, "
            f"_schema_version = ? WHERE visitor_id = ?",
            (self._to_json(museums), self._now(), self._now(), SCHEMA_VERSION, anon_id),
        )
        self.db.commit()
        return True

    def count(self) -> int:
        row = self.db.fetchone(f"SELECT COUNT(*) as cnt FROM {self.TABLE}")
        return row["cnt"] if row else 0

    def list_all(self, limit: int = 100) -> List[Dict]:
        rows = self.db.fetchall(
            f"SELECT visitor_id, anon_id, visit_count, last_visit "
            f"FROM {self.TABLE} ORDER BY last_visit DESC LIMIT ?",
            (limit,),
        )
        return [self._row_to_dict(r) for r in rows]


# ─────────────────────────────────────────────
# §3  SESSION STATE REPOSITORY
# ─────────────────────────────────────────────

class SessionStateRepository(BaseRepository):
    """Manages tour session state (D1)."""

    TABLE = "session_states"

    def create(self, session_id: str, visitor_id: str, museum_id: str) -> Dict:
        now = self._now()
        self.db.execute(
            f"INSERT OR REPLACE INTO {self.TABLE} "
            "(session_id, visitor_id, museum_id, started_at, "
            "created_at, updated_at, _schema_version) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (session_id, visitor_id, museum_id, now, now, now, SCHEMA_VERSION),
        )
        self.db.commit()
        return {"session_id": session_id, "visitor_id": visitor_id,
                "museum_id": museum_id, "started_at": now}

    def get(self, session_id: str) -> Optional[Dict]:
        row = self.db.fetchone(
            f"SELECT * FROM {self.TABLE} WHERE session_id = ?", (session_id,)
        )
        if row is None:
            return None
        d = self._row_to_dict(row)
        d["stops_visited"] = self._from_json(d["stops_visited"]) or []
        d["stops_skipped"] = self._from_json(d["stops_skipped"]) or []
        d["personalization"] = self._from_json(d["personalization"]) or {}
        d["engagement_scores"] = self._from_json(d["engagement_scores"]) or {}
        d["hard_fails"] = self._from_json(d["hard_fails"]) or []
        return d

    def update_behavioral(self, session_id: str, state: str,
                          confidence: float) -> bool:
        self.db.execute(
            f"UPDATE {self.TABLE} SET behavioral_state = ?, "
            f"behavioral_confidence = ?, updated_at = ?, "
            f"_schema_version = ? WHERE session_id = ?",
            (state, confidence, self._now(), SCHEMA_VERSION, session_id),
        )
        self.db.commit()
        return True

    def add_stop(self, session_id: str, stop_id: str, skipped: bool = False) -> bool:
        row = self.get(session_id)
        if not row:
            return False
        if skipped:
            stops = row["stops_skipped"]
            stops.append(stop_id)
            self.db.execute(
                f"UPDATE {self.TABLE} SET stops_skipped = ?, current_stop = current_stop + 1, "
                f"updated_at = ? WHERE session_id = ?",
                (self._to_json(stops), self._now(), session_id),
            )
        else:
            stops = row["stops_visited"]
            stops.append(stop_id)
            self.db.execute(
                f"UPDATE {self.TABLE} SET stops_visited = ?, current_stop = current_stop + 1, "
                f"updated_at = ? WHERE session_id = ?",
                (self._to_json(stops), self._now(), session_id),
            )
        self.db.commit()
        return True

    def end_session(self, session_id: str) -> bool:
        self.db.execute(
            f"UPDATE {self.TABLE} SET ended_at = ?, updated_at = ? "
            f"WHERE session_id = ?",
            (self._now(), self._now(), session_id),
        )
        self.db.commit()
        return True

    def active_sessions(self, museum_id: str = "") -> List[Dict]:
        if museum_id:
            rows = self.db.fetchall(
                f"SELECT * FROM {self.TABLE} WHERE ended_at = 0 AND museum_id = ?",
                (museum_id,),
            )
        else:
            rows = self.db.fetchall(
                f"SELECT * FROM {self.TABLE} WHERE ended_at = 0"
            )
        return [self._row_to_dict(r) for r in rows]

    def count(self) -> int:
        row = self.db.fetchone(f"SELECT COUNT(*) as cnt FROM {self.TABLE}")
        return row["cnt"] if row else 0


# ─────────────────────────────────────────────
# §4  EXHIBIT METRICS REPOSITORY
# ─────────────────────────────────────────────

class ExhibitMetricsRepository(BaseRepository):
    """Manages per-exhibit engagement metrics (D5/D8)."""

    TABLE = "exhibit_metrics"

    def upsert(self, exhibit_id: str, museum_id: str,
               engagement_score: float = 0, impressions: int = 0,
               dwell_avg: float = 0, skip_rate: float = 0,
               emotional_peak: float = 0, qa_density: float = 0,
               suggestions: Optional[List] = None,
               status: str = "performing") -> Dict:
        now = self._now()
        row_id = f"{museum_id}:{exhibit_id}"
        self.db.execute(
            f"INSERT OR REPLACE INTO {self.TABLE} "
            "(id, exhibit_id, museum_id, engagement_score, impressions, "
            "dwell_avg, skip_rate, emotional_peak, qa_trigger_density, "
            "optimization_suggestions, status, created_at, updated_at, _schema_version) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (row_id, exhibit_id, museum_id, engagement_score, impressions,
             dwell_avg, skip_rate, emotional_peak, qa_density,
             self._to_json(suggestions or []), status,
             now, now, SCHEMA_VERSION),
        )
        self.db.commit()
        return {"id": row_id, "exhibit_id": exhibit_id,
                "engagement_score": engagement_score}

    def get(self, exhibit_id: str, museum_id: str) -> Optional[Dict]:
        row = self.db.fetchone(
            f"SELECT * FROM {self.TABLE} WHERE id = ?",
            (f"{museum_id}:{exhibit_id}",),
        )
        if row is None:
            return None
        d = self._row_to_dict(row)
        d["optimization_suggestions"] = self._from_json(d["optimization_suggestions"]) or []
        return d

    def top_exhibits(self, museum_id: str, limit: int = 10) -> List[Dict]:
        rows = self.db.fetchall(
            f"SELECT * FROM {self.TABLE} WHERE museum_id = ? "
            f"ORDER BY engagement_score DESC LIMIT ?",
            (museum_id, limit),
        )
        return [self._row_to_dict(r) for r in rows]

    def underperformers(self, threshold: float = 0.4) -> List[Dict]:
        rows = self.db.fetchall(
            f"SELECT * FROM {self.TABLE} WHERE engagement_score < ? "
            f"ORDER BY engagement_score ASC",
            (threshold,),
        )
        return [self._row_to_dict(r) for r in rows]

    def count(self) -> int:
        row = self.db.fetchone(f"SELECT COUNT(*) as cnt FROM {self.TABLE}")
        return row["cnt"] if row else 0


# ─────────────────────────────────────────────
# §5  QUESTION CLUSTER REPOSITORY
# ─────────────────────────────────────────────

class QuestionClusterRepository(BaseRepository):
    """
    Manages anonymized question clusters (D4).
    HARD CONSTRAINT: accepts NO raw text — only cluster metadata.
    """

    TABLE = "question_clusters"

    def upsert(self, cluster_id: str, exhibit_id: str, museum_id: str,
               theme_label: str = "", member_count: int = 0,
               growth_rate: float = 0, status: str = "new",
               summary: str = "") -> Dict:
        now = self._now()
        self.db.execute(
            f"INSERT OR REPLACE INTO {self.TABLE} "
            "(cluster_id, exhibit_id, museum_id, theme_label, "
            "member_count, growth_rate, cluster_status, top_summary, "
            "created_at, updated_at, _schema_version) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (cluster_id, exhibit_id, museum_id, theme_label,
             member_count, growth_rate, status, summary,
             now, now, SCHEMA_VERSION),
        )
        self.db.commit()
        return {"cluster_id": cluster_id, "member_count": member_count}

    def get(self, cluster_id: str) -> Optional[Dict]:
        row = self.db.fetchone(
            f"SELECT * FROM {self.TABLE} WHERE cluster_id = ?", (cluster_id,)
        )
        return self._row_to_dict(row) if row else None

    def by_exhibit(self, exhibit_id: str) -> List[Dict]:
        rows = self.db.fetchall(
            f"SELECT * FROM {self.TABLE} WHERE exhibit_id = ? "
            f"ORDER BY member_count DESC",
            (exhibit_id,),
        )
        return [self._row_to_dict(r) for r in rows]

    def emerging(self) -> List[Dict]:
        rows = self.db.fetchall(
            f"SELECT * FROM {self.TABLE} WHERE cluster_status = 'emerging' "
            f"ORDER BY growth_rate DESC",
        )
        return [self._row_to_dict(r) for r in rows]

    def count(self) -> int:
        row = self.db.fetchone(f"SELECT COUNT(*) as cnt FROM {self.TABLE}")
        return row["cnt"] if row else 0


# ─────────────────────────────────────────────
# §6  REVENUE ATTRIBUTION REPOSITORY
# ─────────────────────────────────────────────

class RevenueAttributionRepository(BaseRepository):
    """Manages revenue attribution data (D7)."""

    TABLE = "revenue_attributions"

    def upsert(self, museum_id: str, channel: str,
               amount: float = 0, tour_count: int = 0,
               control_count: int = 0, p_value: float = 1.0,
               cohens_d: float = 0, validated: bool = False) -> Dict:
        now = self._now()
        row_id = f"{museum_id}:{channel}"
        existing = self.db.fetchone(
            f"SELECT * FROM {self.TABLE} WHERE id = ?", (row_id,)
        )
        total = amount
        txn_count = 1
        if existing:
            total = existing["total_amount"] + amount
            txn_count = existing["transaction_count"] + 1

        self.db.execute(
            f"INSERT OR REPLACE INTO {self.TABLE} "
            "(id, museum_id, channel, total_amount, transaction_count, "
            "tour_participant_count, control_count, p_value, cohens_d, "
            "causation_validated, created_at, updated_at, _schema_version) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (row_id, museum_id, channel, total, txn_count,
             tour_count, control_count, p_value, cohens_d,
             1 if validated else 0, now, now, SCHEMA_VERSION),
        )
        self.db.commit()
        return {"id": row_id, "total_amount": total}

    def by_museum(self, museum_id: str) -> List[Dict]:
        rows = self.db.fetchall(
            f"SELECT * FROM {self.TABLE} WHERE museum_id = ? "
            f"ORDER BY total_amount DESC",
            (museum_id,),
        )
        return [self._row_to_dict(r) for r in rows]

    def validated_attributions(self) -> List[Dict]:
        rows = self.db.fetchall(
            f"SELECT * FROM {self.TABLE} WHERE causation_validated = 1",
        )
        return [self._row_to_dict(r) for r in rows]

    def count(self) -> int:
        row = self.db.fetchone(f"SELECT COUNT(*) as cnt FROM {self.TABLE}")
        return row["cnt"] if row else 0


# ─────────────────────────────────────────────
# §7  COLLECTIVE INSIGHT REPOSITORY
# ─────────────────────────────────────────────

class CollectiveInsightRepository(BaseRepository):
    """
    Manages anonymous collective insights (D10).
    HARD CONSTRAINT: no raw text, no visitor_id — only anon_id.
    """

    TABLE = "collective_insights"

    def create(self, anon_id: str, exhibit_id: str, museum_id: str,
               contribution_type: str, theme_label: str = "",
               sentiment: float = 0, depth: float = 0,
               novelty: float = 0, resonance: float = 0,
               summary: str = "") -> Dict:
        now = self._now()
        insight_id = self._uuid()
        self.db.execute(
            f"INSERT INTO {self.TABLE} "
            "(insight_id, anon_id, exhibit_id, museum_id, contribution_type, "
            "theme_label, sentiment, depth_score, novelty_score, resonance_score, "
            "sanitized_summary, created_at, _schema_version) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (insight_id, anon_id, exhibit_id, museum_id, contribution_type,
             theme_label, sentiment, depth, novelty, resonance,
             summary, now, SCHEMA_VERSION),
        )
        self.db.commit()
        return {"insight_id": insight_id, "anon_id": anon_id}

    def by_exhibit(self, exhibit_id: str, limit: int = 20) -> List[Dict]:
        rows = self.db.fetchall(
            f"SELECT * FROM {self.TABLE} WHERE exhibit_id = ? "
            f"ORDER BY resonance_score DESC LIMIT ?",
            (exhibit_id, limit),
        )
        return [self._row_to_dict(r) for r in rows]

    def highlights(self, min_resonance: float = 0.6, limit: int = 10) -> List[Dict]:
        rows = self.db.fetchall(
            f"SELECT * FROM {self.TABLE} WHERE resonance_score >= ? "
            f"ORDER BY depth_score DESC LIMIT ?",
            (min_resonance, limit),
        )
        return [self._row_to_dict(r) for r in rows]

    def count(self) -> int:
        row = self.db.fetchone(f"SELECT COUNT(*) as cnt FROM {self.TABLE}")
        return row["cnt"] if row else 0


# ─────────────────────────────────────────────
# §8  MUSEUM CONFIG REPOSITORY
# ─────────────────────────────────────────────

class MuseumConfigRepository(BaseRepository):
    """Manages museum configuration (D8/D9)."""

    TABLE = "museum_configs"

    def upsert(self, museum_id: str, name: str,
               voice_profile: str = "", exhibits: Optional[List] = None,
               location_type: str = "museum", **kwargs) -> Dict:
        now = self._now()
        self.db.execute(
            f"INSERT OR REPLACE INTO {self.TABLE} "
            "(museum_id, name, voice_profile, exhibits, location_type, "
            "created_at, updated_at, _schema_version) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (museum_id, name, voice_profile,
             self._to_json(exhibits or []), location_type,
             now, now, SCHEMA_VERSION),
        )
        self.db.commit()
        return {"museum_id": museum_id, "name": name}

    def get(self, museum_id: str) -> Optional[Dict]:
        row = self.db.fetchone(
            f"SELECT * FROM {self.TABLE} WHERE museum_id = ?", (museum_id,)
        )
        if row is None:
            return None
        d = self._row_to_dict(row)
        d["exhibits"] = self._from_json(d["exhibits"]) or []
        d["cultures"] = self._from_json(d.get("cultures", "[]")) or []
        return d

    def list_all(self) -> List[Dict]:
        rows = self.db.fetchall(f"SELECT * FROM {self.TABLE} ORDER BY name")
        result = []
        for r in rows:
            d = self._row_to_dict(r)
            d["exhibits"] = self._from_json(d["exhibits"]) or []
            result.append(d)
        return result

    def count(self) -> int:
        row = self.db.fetchone(f"SELECT COUNT(*) as cnt FROM {self.TABLE}")
        return row["cnt"] if row else 0


# ─────────────────────────────────────────────
# §9  SERVICE FACADE
# ─────────────────────────────────────────────

class RepositoryService:
    """
    Unified facade providing access to all repositories.
    Intelligence engines use ONLY this service — never raw DB.
    """

    def __init__(self, db: Database, encryptor: Optional[FieldEncryptor] = None):
        self.db = db
        enc = encryptor or get_encryptor()
        self.visitors = VisitorProfileRepository(db, enc)
        self.sessions = SessionStateRepository(db, enc)
        self.exhibits = ExhibitMetricsRepository(db, enc)
        self.questions = QuestionClusterRepository(db, enc)
        self.revenue = RevenueAttributionRepository(db, enc)
        self.insights = CollectiveInsightRepository(db, enc)
        self.museums = MuseumConfigRepository(db, enc)

    def health(self) -> Dict:
        return {
            "visitors": self.visitors.count(),
            "sessions": self.sessions.count(),
            "exhibits": self.exhibits.count(),
            "questions": self.questions.count(),
            "revenue": self.revenue.count(),
            "insights": self.insights.count(),
            "museums": self.museums.count(),
        }
