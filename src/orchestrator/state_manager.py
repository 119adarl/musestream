"""
State Manager — Snapshot-Isolated State for Agent D11
======================================================
Provides three state containers:
  - SessionState:   per-tour-session runtime state
  - VisitorSnapshot: per-visitor profile (mastery, preferences, history)
  - MuseumSnapshot:  per-museum context (exhibits, voice, metrics)

Critical safety properties:
  1. Snapshot isolation — agents read immutable snapshots, never live state
  2. Versioned writes — every mutation bumps a version counter
  3. Copy-on-read — get_snapshot() returns a deep copy
  4. Atomic writes — commit() is all-or-nothing per state section
  5. Write validation — payloads are schema-checked before commit

Hard Fail conditions:
  - Data race: two agents writing the same state section concurrently
  - Partial read: agent reads state mid-write from another agent
  Both are structurally prevented by snapshot isolation.
"""

from __future__ import annotations

import copy
import threading
import time
from collections import defaultdict
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Optional


# ─────────────────────────────────────────────
# §1  STATE SECTIONS
# ─────────────────────────────────────────────

class StateSection(Enum):
    SESSION = "session"
    VISITOR = "visitor"
    MUSEUM = "museum"
    BEHAVIORAL = "behavioral"        # D1 state
    MASTERY = "mastery"              # D2 state
    PERSONALIZATION = "personalization"  # D3 state
    QUESTIONS = "questions"          # D4 state
    ENGAGEMENT = "engagement"        # D5 state
    FINE_TUNING = "fine_tuning"      # D6 state
    REVENUE = "revenue"              # D7 state
    OPTIMIZATION = "optimization"    # D8 state
    LOCATION = "location"            # D9 state
    COLLECTIVE = "collective"        # D10 state


# Required keys per state section for write validation
STATE_SCHEMAS: dict[StateSection, set[str]] = {
    StateSection.SESSION: {"session_id", "visitor_id", "museum_id", "started_at"},
    StateSection.VISITOR: {"visitor_id", "visit_count"},
    StateSection.MUSEUM: {"museum_id", "name"},
    StateSection.BEHAVIORAL: {"visitor_id", "state", "confidence"},
    StateSection.MASTERY: {"visitor_id", "concepts"},
    StateSection.PERSONALIZATION: {"visitor_id", "preferences"},
    StateSection.QUESTIONS: {"exhibit_id", "clusters"},
    StateSection.ENGAGEMENT: {"exhibit_id", "score"},
    StateSection.FINE_TUNING: {"dataset_version"},
    StateSection.REVENUE: {"museum_id", "channels"},
    StateSection.OPTIMIZATION: {"exhibit_id", "suggestions"},
    StateSection.LOCATION: {"site_id", "location_type"},
    StateSection.COLLECTIVE: {"stream_size", "cluster_count"},
}


# ─────────────────────────────────────────────
# §2  SNAPSHOT TYPES
# ─────────────────────────────────────────────

@dataclass
class SessionState:
    """Per-tour-session runtime state."""
    session_id: str = ""
    visitor_id: str = ""
    museum_id: str = ""
    started_at: float = 0.0
    current_stop: int = 0
    stops_visited: list[str] = field(default_factory=list)
    stops_skipped: list[str] = field(default_factory=list)
    behavioral_state: str = "unknown"
    behavioral_confidence: float = 0.0
    mastery_snapshot: dict = field(default_factory=dict)
    personalization_active: dict = field(default_factory=dict)
    engagement_scores: dict = field(default_factory=dict)
    contributions: int = 0
    hard_fails: list[str] = field(default_factory=list)


@dataclass
class VisitorSnapshot:
    """Per-visitor profile across sessions."""
    visitor_id: str = ""
    visit_count: int = 0
    museums_visited: list[str] = field(default_factory=list)
    concept_mastery: dict = field(default_factory=dict)
    preferences: dict = field(default_factory=dict)
    badges: list[str] = field(default_factory=list)
    total_contributions: int = 0
    last_visit: float = 0.0


@dataclass
class MuseumSnapshot:
    """Per-museum context."""
    museum_id: str = ""
    name: str = ""
    exhibits: list[str] = field(default_factory=list)
    voice_profile: str = ""
    engagement_summary: dict = field(default_factory=dict)
    optimization_queue: list[dict] = field(default_factory=list)
    revenue_summary: dict = field(default_factory=dict)
    visitor_count: int = 0


# ─────────────────────────────────────────────
# §3  VERSIONED STATE STORE
# ─────────────────────────────────────────────

@dataclass
class VersionedEntry:
    """A single versioned state entry with audit trail."""
    section: StateSection
    key: str                          # e.g. visitor_id, museum_id
    version: int = 0
    data: dict = field(default_factory=dict)
    last_writer: str = ""             # agent that last wrote
    last_write_time: float = 0.0
    write_count: int = 0
    # Concurrency guard
    write_in_progress: bool = False
    write_lock_holder: str = ""


class StateConflictError(Exception):
    """Raised when a write conflicts with an in-progress write."""
    pass


class SchemaValidationError(Exception):
    """Raised when a state write doesn't match the section schema."""
    pass


class PartialReadError(Exception):
    """Raised if a partial read is detected (should never happen with snapshots)."""
    pass


class StateManager:
    """
    Central state manager with snapshot isolation.

    Architecture:
      - Internal state is stored in VersionedEntry objects.
      - Reads always return deep copies (snapshots).
      - Writes are validated, versioned, and atomic.
      - A write-in-progress flag prevents concurrent mutation
        of the same state section+key (data race guard).

    Agents NEVER hold references to live state.
    """

    def __init__(self):
        # section → key → VersionedEntry
        self._store: dict[StateSection, dict[str, VersionedEntry]] = defaultdict(dict)
        self._lock = threading.Lock()

        # Metrics
        self.total_reads = 0
        self.total_writes = 0
        self.total_conflicts = 0
        self.total_schema_errors = 0
        self.hard_fail_count = 0       # MUST remain 0
        self.hard_fail_details: list[str] = []

        # Write log for audit
        self._write_log: list[dict] = []
        self._max_log = 5_000

    # ── READ (Snapshot) ──

    def get_snapshot(self, section: StateSection, key: str,
                     reader: str = "unknown") -> Optional[dict]:
        """
        Returns an IMMUTABLE deep copy of the state.
        Agents receive a snapshot — never a live reference.

        Hard-fail guard: if write_in_progress is True for this entry,
        we still return the LAST COMMITTED version (not the partial
        update), which is safe. But we log it as a near-miss.
        """
        with self._lock:
            entry = self._store.get(section, {}).get(key)
            if entry is None:
                self.total_reads += 1
                return None

            # Defense-in-depth: detect if we'd be reading during a write
            if entry.write_in_progress:
                # Return last committed data (safe), but log the near-miss
                self._write_log.append({
                    "type": "near_miss_read",
                    "section": section.value,
                    "key": key,
                    "reader": reader,
                    "writer": entry.write_lock_holder,
                    "version": entry.version,
                    "time": time.time(),
                })
                # This is NOT a hard fail because we return committed data.
                # It WOULD be a hard fail if we returned partial data.

            self.total_reads += 1
            # Deep copy — the caller cannot mutate our internal state
            return copy.deepcopy(entry.data)

    def get_version(self, section: StateSection, key: str) -> int:
        """Get the current version of a state entry."""
        with self._lock:
            entry = self._store.get(section, {}).get(key)
            return entry.version if entry else 0

    # ── WRITE (Atomic, Validated, Versioned) ──

    def commit(
        self,
        section: StateSection,
        key: str,
        data: dict,
        writer: str,
        expected_version: Optional[int] = None,
    ) -> tuple[bool, int, str]:
        """
        Atomic write with schema validation and version check.

        Returns (success, new_version, reason).

        If expected_version is provided, the write only succeeds if the
        current version matches (optimistic concurrency control).
        """
        with self._lock:
            # Step 1: Schema validation
            schema = STATE_SCHEMAS.get(section)
            if schema:
                missing = schema - set(data.keys())
                if missing:
                    self.total_schema_errors += 1
                    return False, 0, f"schema_violation: missing {missing}"

            entry = self._store.get(section, {}).get(key)

            if entry is None:
                # New entry
                entry = VersionedEntry(section=section, key=key)
                self._store[section][key] = entry

            # Step 2: Concurrency guard
            if entry.write_in_progress:
                self.total_conflicts += 1
                # This is a NEAR data race — caught and blocked
                self._write_log.append({
                    "type": "write_conflict",
                    "section": section.value,
                    "key": key,
                    "blocked_writer": writer,
                    "current_writer": entry.write_lock_holder,
                    "time": time.time(),
                })
                return False, entry.version, (
                    f"write_conflict: {entry.write_lock_holder} is writing"
                )

            # Step 3: Optimistic version check
            if expected_version is not None and entry.version != expected_version:
                self.total_conflicts += 1
                return False, entry.version, (
                    f"version_mismatch: expected={expected_version}, "
                    f"actual={entry.version}"
                )

            # Step 4: Atomic write
            entry.write_in_progress = True
            entry.write_lock_holder = writer
            try:
                entry.data = copy.deepcopy(data)
                entry.version += 1
                entry.last_writer = writer
                entry.last_write_time = time.time()
                entry.write_count += 1
            finally:
                entry.write_in_progress = False
                entry.write_lock_holder = ""

            self.total_writes += 1

            # Audit log
            self._write_log.append({
                "type": "write",
                "section": section.value,
                "key": key,
                "writer": writer,
                "new_version": entry.version,
                "time": entry.last_write_time,
            })
            if len(self._write_log) > self._max_log:
                self._write_log = self._write_log[-self._max_log:]

            return True, entry.version, "ok"

    # ── HARD FAIL DETECTION ──

    def check_data_race(self, section: StateSection, key: str,
                        reader: str, expected_writer: str) -> tuple[bool, str]:
        """
        Post-hoc check: verify that the data a reader consumed was
        written by the expected agent and is at a consistent version.
        If the data was written by a DIFFERENT agent mid-read, that's
        a hard fail.
        """
        with self._lock:
            entry = self._store.get(section, {}).get(key)
            if entry is None:
                return False, ""

            if entry.write_in_progress and entry.write_lock_holder != expected_writer:
                self.hard_fail_count += 1
                reason = (
                    f"HARD FAIL: data race detected — {reader} reading "
                    f"{section.value}/{key} while {entry.write_lock_holder} "
                    f"is writing (expected writer: {expected_writer})"
                )
                self.hard_fail_details.append(reason)
                return True, reason

            return False, ""

    def verify_snapshot_integrity(
        self,
        section: StateSection,
        key: str,
        snapshot: dict,
        snapshot_version: int,
        reader: str,
    ) -> tuple[bool, str]:
        """
        Verify that a snapshot an agent is using has not been
        superseded by a write that happened DURING the agent's
        processing. If the version jumped by more than expected,
        the agent may be using stale data — but NOT inconsistent data,
        because snapshots are deep copies. Stale is safe; partial is not.
        """
        with self._lock:
            entry = self._store.get(section, {}).get(key)
            if entry is None:
                return False, ""

            if entry.write_in_progress:
                self.hard_fail_count += 1
                reason = (
                    f"HARD FAIL: {reader} verifying snapshot of "
                    f"{section.value}/{key} while write is in progress "
                    f"by {entry.write_lock_holder}"
                )
                self.hard_fail_details.append(reason)
                return True, reason

            return False, ""

    # ── CONVENIENCE METHODS ──

    def session_state(self, session_id: str, reader: str = "unknown") -> Optional[dict]:
        return self.get_snapshot(StateSection.SESSION, session_id, reader)

    def visitor_profile(self, visitor_id: str, reader: str = "unknown") -> Optional[dict]:
        return self.get_snapshot(StateSection.VISITOR, visitor_id, reader)

    def museum_context(self, museum_id: str, reader: str = "unknown") -> Optional[dict]:
        return self.get_snapshot(StateSection.MUSEUM, museum_id, reader)

    def agent_state(self, section: StateSection, key: str,
                    reader: str = "unknown") -> Optional[dict]:
        return self.get_snapshot(section, key, reader)

    # ── DIAGNOSTICS ──

    def diagnostics(self) -> dict:
        total_entries = sum(
            len(entries) for entries in self._store.values()
        )
        return {
            "total_entries": total_entries,
            "total_reads": self.total_reads,
            "total_writes": self.total_writes,
            "total_conflicts": self.total_conflicts,
            "total_schema_errors": self.total_schema_errors,
            "hard_fail_count": self.hard_fail_count,
            "write_log_size": len(self._write_log),
        }

    def section_summary(self) -> dict[str, int]:
        return {
            section.value: len(entries)
            for section, entries in self._store.items()
        }

    def all_keys(self, section: StateSection) -> list[str]:
        return list(self._store.get(section, {}).keys())

    def near_misses(self) -> list[dict]:
        return [
            log for log in self._write_log
            if log.get("type") == "near_miss_read"
        ]

    def conflicts(self) -> list[dict]:
        return [
            log for log in self._write_log
            if log.get("type") == "write_conflict"
        ]
