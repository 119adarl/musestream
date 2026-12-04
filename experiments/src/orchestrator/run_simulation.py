#!/usr/bin/env python3
"""
Agent D11: Central Intelligence Orchestrator — 30-Cycle Simulation
===================================================================
Integration simulation that exercises all 10 agent domains through
a unified event bus, state manager, and orchestration engine.

Includes a hard-fail test suite validating:
  T1. Data race prevention (concurrent write detection)
  T2. Partial read prevention (snapshot isolation)
  T3. Circuit breaker cascade on hard fail
  T4. Event idempotency (duplicate rejection)
  T5. Schema validation (malformed event rejection)
  T6. Cross-agent mutation validation
  T7. DAG cycle detection (structural guarantee)
  T8. Processing order enforcement

Run: python3 -m src.orchestrator.run_simulation
  or: python3 src/orchestrator/run_simulation.py
"""

import copy
import math
import random
import sys
import os
import time
from collections import defaultdict
from dataclasses import dataclass, field
from typing import Optional

# Allow running from repo root or from Desktop
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from src.orchestrator.event_bus import (
    EventBus, Event, EventType, EVENT_SCHEMA,
    SchemaValidationError, DuplicateEventError,
)
from src.orchestrator.state_manager import (
    StateManager, StateSection, SessionState,
    VisitorSnapshot, MuseumSnapshot,
)
from src.orchestrator.orchestrator import (
    Orchestrator, AgentID, AgentNode, CircuitBreaker,
    CircuitState, DAG_EDGES, topological_sort,
    get_downstream, get_upstream,
)


# ─────────────────────────────────────────────
# §1  CONSTANTS & CONFIG
# ─────────────────────────────────────────────

NUM_CYCLES = 30

MUSEUMS = {
    "MET":    {"name": "Metropolitan Museum",  "exhibits": ["EX01","EX02","EX03","EX04"]},
    "MOMA":   {"name": "Museum of Modern Art", "exhibits": ["EX03","EX05","EX06","EX08"]},
    "TATE":   {"name": "Tate Modern",          "exhibits": ["EX01","EX06","EX07","EX08"]},
    "LOUVRE": {"name": "Louvre Museum",         "exhibits": ["EX02","EX04","EX09","EX10"]},
}

EXHIBITS = ["EX01","EX02","EX03","EX04","EX05","EX06","EX07","EX08","EX09","EX10"]

BEHAVIORAL_STATES = ["Focused", "Skimming", "Overloaded", "Curious", "Distracted"]
CONTRIBUTION_TYPES = ["reflection", "question", "observation", "reaction", "comparison"]
REVENUE_CHANNELS = ["gift_shop", "cafe", "membership", "ticket_upgrade", "general"]


# ─────────────────────────────────────────────
# §2  AGENT PROCESSORS (Simulation Logic)
# ─────────────────────────────────────────────

class AgentProcessors:
    """
    Simulated agent processors that read snapshots, compute results,
    and commit state — exercising every subsystem.
    """

    def __init__(self, seed: int = 42):
        self.rng = random.Random(seed)
        self.processing_log: list[dict] = []

    def _log(self, agent: str, event_type: str, key: str, action: str):
        self.processing_log.append({
            "agent": agent, "event_type": event_type,
            "key": key, "action": action, "time": time.time(),
        })

    # ── D1: Behavioral Adaptation ──
    def d1_processor(self, event: Event, snapshots: dict,
                     state: StateManager, bus: EventBus
                     ) -> tuple[bool, Optional[str]]:
        vid = event.payload.get("visitor_id", "")
        if not vid:
            return True, None

        # Read mastery snapshot if available (D2 → D1 dependency)
        mastery_snap = state.get_snapshot(StateSection.MASTERY, vid, reader="D1")
        mastery_level = 0
        if mastery_snap:
            concepts = mastery_snap.get("concepts", {})
            mastery_level = len(concepts)

        # Classify behavioral state
        bstate = self.rng.choice(BEHAVIORAL_STATES)
        confidence = round(self.rng.uniform(0.55, 0.95), 3)

        # Adjust based on mastery (D2→D1 route)
        if mastery_level > 3:
            confidence = min(0.98, confidence + 0.05)

        # Write behavioral state
        state.commit(
            StateSection.BEHAVIORAL, vid,
            {"visitor_id": vid, "state": bstate, "confidence": confidence,
             "mastery_context": mastery_level, "pacing_factor": round(1.0 + (1 - confidence) * 0.3, 3)},
            writer="D1",
        )

        # Emit behavioral state event (D1→D3 route)
        downstream_event = Event.create(
            EventType.BEHAVIORAL_STATE,
            source_agent="D1",
            payload={"visitor_id": vid, "state": bstate, "confidence": confidence},
            correlation_id=event.correlation_id,
            causation_id=event.event_id,
        )
        bus.publish(downstream_event)

        self._log("D1", event.event_type.value, vid, f"state={bstate}")
        return True, None

    # ── D2: Long-Term Memory ──
    def d2_processor(self, event: Event, snapshots: dict,
                     state: StateManager, bus: EventBus
                     ) -> tuple[bool, Optional[str]]:
        vid = event.payload.get("visitor_id", "")
        if not vid:
            return True, None

        # Load or create visitor profile
        profile = state.get_snapshot(StateSection.VISITOR, vid, reader="D2")
        visit_count = 1
        museums = []
        concepts = {}
        if profile:
            visit_count = profile.get("visit_count", 0) + 1
            museums = profile.get("museums_visited", [])
            concepts = profile.get("concept_mastery", {})

        museum_id = event.payload.get("museum_id", "")
        if museum_id and museum_id not in museums:
            museums.append(museum_id)

        # Update concept mastery (simulate learning)
        new_concept = f"concept_{self.rng.randint(1, 20):02d}"
        mastery_val = self.rng.choice(["full", "familiar", "faded"])
        concepts[new_concept] = mastery_val

        state.commit(
            StateSection.VISITOR, vid,
            {"visitor_id": vid, "visit_count": visit_count,
             "museums_visited": museums, "concept_mastery": concepts,
             "last_visit": time.time()},
            writer="D2",
        )

        state.commit(
            StateSection.MASTERY, vid,
            {"visitor_id": vid, "concepts": concepts},
            writer="D2",
        )

        # Emit mastery update (D2→D1 route)
        mastery_event = Event.create(
            EventType.MASTERY_UPDATE,
            source_agent="D2",
            payload={"visitor_id": vid, "concept_id": new_concept,
                     "mastery_level": mastery_val},
            correlation_id=event.correlation_id,
            causation_id=event.event_id,
        )
        bus.publish(mastery_event)

        self._log("D2", event.event_type.value, vid, f"concepts={len(concepts)}")
        return True, None

    # ── D3: Personalization ──
    def d3_processor(self, event: Event, snapshots: dict,
                     state: StateManager, bus: EventBus
                     ) -> tuple[bool, Optional[str]]:
        vid = event.payload.get("visitor_id", "")
        if not vid:
            return True, None

        # Read D1 behavioral state and D2 mastery (dependency routes)
        behavioral = state.get_snapshot(StateSection.BEHAVIORAL, vid, reader="D3")
        mastery = state.get_snapshot(StateSection.MASTERY, vid, reader="D3")

        prefs = {}
        bstate = "unknown"
        if behavioral:
            bstate = behavioral.get("state", "unknown")
            prefs["pacing"] = behavioral.get("pacing_factor", 1.0)

        if mastery:
            n_concepts = len(mastery.get("concepts", {}))
            prefs["complexity"] = min(1.0, n_concepts / 10.0)
        else:
            prefs["complexity"] = 0.5

        prefs["curiosity"] = round(self.rng.uniform(0.3, 0.9), 3)
        prefs["emotional_density"] = round(self.rng.uniform(0.2, 0.8), 3)

        state.commit(
            StateSection.PERSONALIZATION, vid,
            {"visitor_id": vid, "preferences": prefs,
             "based_on_state": bstate},
            writer="D3",
        )

        self._log("D3", event.event_type.value, vid, f"prefs={len(prefs)}")
        return True, None

    # ── D4: Question Intelligence ──
    def d4_processor(self, event: Event, snapshots: dict,
                     state: StateManager, bus: EventBus
                     ) -> tuple[bool, Optional[str]]:
        eid = event.payload.get("exhibit_id", "")
        if not eid:
            return True, None

        current = state.get_snapshot(StateSection.QUESTIONS, eid, reader="D4")
        clusters = {}
        if current:
            clusters = current.get("clusters", {})

        cluster_id = f"cl_{self.rng.randint(1, 8):02d}"
        clusters[cluster_id] = clusters.get(cluster_id, 0) + 1

        state.commit(
            StateSection.QUESTIONS, eid,
            {"exhibit_id": eid, "clusters": clusters,
             "total_questions": sum(clusters.values())},
            writer="D4",
        )

        # Emit cluster event (D4→D10 route)
        cluster_event = Event.create(
            EventType.QUESTION_CLUSTER,
            source_agent="D4",
            payload={"exhibit_id": eid, "cluster_id": cluster_id,
                     "member_count": clusters[cluster_id]},
            correlation_id=event.correlation_id,
            causation_id=event.event_id,
        )
        bus.publish(cluster_event)

        self._log("D4", event.event_type.value, eid, f"clusters={len(clusters)}")
        return True, None

    # ── D5: Engagement Intelligence ──
    def d5_processor(self, event: Event, snapshots: dict,
                     state: StateManager, bus: EventBus
                     ) -> tuple[bool, Optional[str]]:
        eid = event.payload.get("exhibit_id", "")
        if not eid:
            return True, None

        current = state.get_snapshot(StateSection.ENGAGEMENT, eid, reader="D5")
        score = 0.5
        impressions = 0
        if current:
            score = current.get("score", 0.5)
            impressions = current.get("impressions", 0)

        # Update engagement
        delta = self.rng.gauss(0, 0.05)
        score = round(max(0.1, min(0.99, score + delta)), 4)
        impressions += 1

        state.commit(
            StateSection.ENGAGEMENT, eid,
            {"exhibit_id": eid, "score": score, "impressions": impressions,
             "dwell_avg": round(self.rng.uniform(20, 120), 1),
             "skip_rate": round(self.rng.uniform(0.05, 0.35), 3)},
            writer="D5",
        )

        self._log("D5", event.event_type.value, eid, f"score={score}")
        return True, None

    # ── D6: Fine-Tuning (offline — minimal processing) ──
    def d6_processor(self, event: Event, snapshots: dict,
                     state: StateManager, bus: EventBus
                     ) -> tuple[bool, Optional[str]]:
        state.commit(
            StateSection.FINE_TUNING, "pipeline",
            {"dataset_version": f"v{self.rng.randint(1, 50)}",
             "samples": self.rng.randint(100, 5000),
             "quality_gate_pass_rate": round(self.rng.uniform(0.7, 0.95), 3)},
            writer="D6",
        )
        self._log("D6", "offline", "pipeline", "dataset_updated")
        return True, None

    # ── D7: Revenue Attribution ──
    def d7_processor(self, event: Event, snapshots: dict,
                     state: StateManager, bus: EventBus
                     ) -> tuple[bool, Optional[str]]:
        mid = event.payload.get("museum_id", "")
        if not mid:
            return True, None

        current = state.get_snapshot(StateSection.REVENUE, mid, reader="D7")
        channels = {}
        if current:
            channels = current.get("channels", {})

        channel = event.payload.get("channel", "general")
        amount = event.payload.get("amount", 0)
        channels[channel] = channels.get(channel, 0) + amount

        state.commit(
            StateSection.REVENUE, mid,
            {"museum_id": mid, "channels": channels,
             "total_revenue": sum(channels.values()),
             "transactions": current.get("transactions", 0) + 1 if current else 1},
            writer="D7",
        )

        self._log("D7", event.event_type.value, mid, f"ch={channel} amt={amount}")
        return True, None

    # ── D8: Content Optimization ──
    def d8_processor(self, event: Event, snapshots: dict,
                     state: StateManager, bus: EventBus
                     ) -> tuple[bool, Optional[str]]:
        eid = event.payload.get("exhibit_id", "")
        if not eid:
            return True, None

        # Read D5 engagement (D5→D8 route)
        engagement = state.get_snapshot(StateSection.ENGAGEMENT, eid, reader="D8")
        eng_score = 0.5
        if engagement:
            eng_score = engagement.get("score", 0.5)

        suggestions = []
        if eng_score < 0.5:
            suggestions.append({"type": "rewrite", "priority": round(1.0 - eng_score, 2)})
        elif eng_score < 0.65:
            suggestions.append({"type": "micro_adjust", "priority": round(0.7 - eng_score, 2)})
        else:
            suggestions.append({"type": "ab_test", "priority": 0.3})

        state.commit(
            StateSection.OPTIMIZATION, eid,
            {"exhibit_id": eid, "suggestions": suggestions,
             "based_on_engagement": eng_score,
             "museum_id": event.payload.get("museum_id", "")},
            writer="D8",
        )

        self._log("D8", event.event_type.value, eid, f"sugg={len(suggestions)}")
        return True, None

    # ── D9: Location Expansion ──
    def d9_processor(self, event: Event, snapshots: dict,
                     state: StateManager, bus: EventBus
                     ) -> tuple[bool, Optional[str]]:
        eid = event.payload.get("exhibit_id", "")
        mid = event.payload.get("museum_id", "")
        if not eid:
            return True, None

        state.commit(
            StateSection.LOCATION, f"{mid}:{eid}",
            {"site_id": mid, "location_type": "museum",
             "exhibit_id": eid,
             "spatial_coherence": round(self.rng.uniform(0.4, 0.9), 3),
             "provenance_confidence": round(self.rng.uniform(0.6, 0.98), 3)},
            writer="D9",
        )

        self._log("D9", event.event_type.value, f"{mid}:{eid}", "location_adapted")
        return True, None

    # ── D10: Collective Intelligence ──
    def d10_processor(self, event: Event, snapshots: dict,
                      state: StateManager, bus: EventBus
                      ) -> tuple[bool, Optional[str]]:
        current = state.get_snapshot(StateSection.COLLECTIVE, "global", reader="D10")
        stream_size = 0
        cluster_count = 0
        contributions = 0
        if current:
            stream_size = current.get("stream_size", 0)
            cluster_count = current.get("cluster_count", 0)
            contributions = current.get("contributions", 0)

        stream_size += 1
        contributions += 1
        if contributions % 5 == 0:
            cluster_count += 1

        state.commit(
            StateSection.COLLECTIVE, "global",
            {"stream_size": stream_size, "cluster_count": cluster_count,
             "contributions": contributions,
             "badges_awarded": contributions // 7},
            writer="D10",
        )

        self._log("D10", event.event_type.value, "global",
                  f"stream={stream_size} clusters={cluster_count}")
        return True, None


# ─────────────────────────────────────────────
# §3  EVENT GENERATOR
# ─────────────────────────────────────────────

class EventGenerator:
    """Generates realistic event streams for simulation."""

    def __init__(self, seed: int = 99):
        self.rng = random.Random(seed)
        self.visitor_counter = 0

    def generate_cycle(self, cycle: int) -> list[Event]:
        events = []

        # 3-6 visitors per cycle
        n_visitors = self.rng.randint(3, 6)
        for _ in range(n_visitors):
            self.visitor_counter += 1
            vid = f"V{self.visitor_counter:05d}"
            mid = self.rng.choice(list(MUSEUMS.keys()))
            museum = MUSEUMS[mid]

            # Visitor arrives
            events.append(Event.create(
                EventType.VISITOR, "simulator",
                {"visitor_id": vid, "museum_id": mid, "action": "enter"},
            ))

            # Visit 2-4 exhibits
            n_exhibits = self.rng.randint(2, 4)
            visited = self.rng.sample(museum["exhibits"], min(n_exhibits, len(museum["exhibits"])))

            for eid in visited:
                events.append(Event.create(
                    EventType.EXHIBIT, "simulator",
                    {"visitor_id": vid, "exhibit_id": eid,
                     "museum_id": mid, "action": "view"},
                ))

                # 40% chance of engagement signals
                if self.rng.random() < 0.40:
                    events.append(Event.create(
                        EventType.ENGAGEMENT, "simulator",
                        {"session_id": f"S{self.visitor_counter:05d}",
                         "exhibit_id": eid, "museum_id": mid,
                         "signals": {"dwell": self.rng.uniform(15, 120),
                                     "emotion": self.rng.uniform(0, 1)}},
                    ))

                # 25% chance of contribution
                if self.rng.random() < 0.25:
                    events.append(Event.create(
                        EventType.CONTRIBUTION, "simulator",
                        {"visitor_id": vid, "exhibit_id": eid,
                         "museum_id": mid,
                         "contribution_type": self.rng.choice(CONTRIBUTION_TYPES),
                         "content": "simulated_insight"},
                    ))

            # 60% chance of post-tour spend
            if self.rng.random() < 0.60:
                events.append(Event.create(
                    EventType.REVENUE, "simulator",
                    {"visitor_id": vid, "museum_id": mid,
                     "channel": self.rng.choice(REVENUE_CHANNELS),
                     "amount": round(self.rng.uniform(5, 80), 2)},
                ))

        return events


# ─────────────────────────────────────────────
# §4  HARD-FAIL TEST SUITE
# ─────────────────────────────────────────────

RESET = "\033[0m"
BOLD = "\033[1m"
DIM = "\033[2m"
RED = "\033[91m"
GREEN = "\033[92m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
MAGENTA = "\033[95m"
WHITE = "\033[97m"
BG_RED = "\033[41m"
BG_GREEN = "\033[42m"


def bar(value: float, width: int = 16, fill: str = "█", empty: str = "░") -> str:
    n = int(round(max(0.0, min(1.0, value)) * width))
    return fill * n + empty * (width - n)


class HardFailTestSuite:
    """
    8 structural tests validating the orchestrator's safety guarantees.
    """

    def __init__(self):
        self.results: list[tuple[str, bool, str]] = []

    def run_all(self):
        self.t1_data_race_prevention()
        self.t2_partial_read_prevention()
        self.t3_circuit_breaker_cascade()
        self.t4_event_idempotency()
        self.t5_schema_validation()
        self.t6_cross_agent_mutation()
        self.t7_dag_cycle_detection()
        self.t8_processing_order()

    def _pass(self, name: str, detail: str = ""):
        self.results.append((name, True, detail))

    def _fail(self, name: str, detail: str = ""):
        self.results.append((name, False, detail))

    # ── T1: Data Race Prevention ──
    def t1_data_race_prevention(self):
        """Verify that concurrent writes to the same state key are blocked."""
        sm = StateManager()
        # First write succeeds
        ok1, v1, _ = sm.commit(
            StateSection.BEHAVIORAL, "test_v",
            {"visitor_id": "test_v", "state": "Focused", "confidence": 0.8},
            writer="D1",
        )
        # Simulate concurrent write by manually setting write_in_progress
        entry = sm._store[StateSection.BEHAVIORAL]["test_v"]
        entry.write_in_progress = True
        entry.write_lock_holder = "D1"

        ok2, v2, reason = sm.commit(
            StateSection.BEHAVIORAL, "test_v",
            {"visitor_id": "test_v", "state": "Curious", "confidence": 0.9},
            writer="D3",
        )
        entry.write_in_progress = False

        if ok1 and not ok2 and "write_conflict" in reason:
            self._pass("T1: Data Race Prevention",
                       f"Concurrent write blocked: {reason}")
        else:
            self._fail("T1: Data Race Prevention",
                       f"Expected conflict, got ok1={ok1}, ok2={ok2}")

    # ── T2: Partial Read Prevention ──
    def t2_partial_read_prevention(self):
        """Verify snapshots return committed data even during writes."""
        sm = StateManager()
        sm.commit(
            StateSection.MASTERY, "test_v",
            {"visitor_id": "test_v", "concepts": {"c1": "full"}},
            writer="D2",
        )
        # Simulate write-in-progress
        entry = sm._store[StateSection.MASTERY]["test_v"]
        entry.write_in_progress = True
        entry.write_lock_holder = "D2"

        # Read should return LAST COMMITTED data (not partial)
        snap = sm.get_snapshot(StateSection.MASTERY, "test_v", reader="D3")
        entry.write_in_progress = False

        if snap and snap.get("concepts", {}).get("c1") == "full":
            # Verify it's a deep copy
            snap["concepts"]["c1"] = "MUTATED"
            original = sm.get_snapshot(StateSection.MASTERY, "test_v", reader="D3")
            if original["concepts"]["c1"] == "full":
                self._pass("T2: Partial Read Prevention",
                           "Snapshot returned committed data; mutation isolated")
            else:
                self._fail("T2: Partial Read Prevention",
                           "Snapshot mutation leaked to internal state!")
        else:
            self._fail("T2: Partial Read Prevention",
                       f"Expected committed data, got: {snap}")

    # ── T3: Circuit Breaker Cascade ──
    def t3_circuit_breaker_cascade(self):
        """Verify that a hard fail in D1 cascades to D3 (D1→D3 edge)."""
        bus = EventBus()
        sm = StateManager()
        orch = Orchestrator(bus, sm)

        # Register a processor that hard-fails for D1
        def failing_d1(event, snap, state, b):
            return False, "simulated hard fail in D1"

        orch.register_processor(AgentID.D1, failing_d1)

        # Publish an event that D1 subscribes to
        event = Event.create(
            EventType.VISITOR, "test",
            {"visitor_id": "V_test", "museum_id": "MET", "action": "enter"},
        )
        bus.publish(event)

        d1_open = orch.agents[AgentID.D1].circuit.is_open()
        d3_open = orch.agents[AgentID.D3].circuit.is_open()

        if d1_open and d3_open:
            self._pass("T3: Circuit Breaker Cascade",
                       "D1 hard fail → D1 tripped + D3 cascaded (D1→D3 edge)")
        else:
            self._fail("T3: Circuit Breaker Cascade",
                       f"D1 open={d1_open}, D3 open={d3_open}")

    # ── T4: Event Idempotency ──
    def t4_event_idempotency(self):
        """Verify duplicate events are rejected."""
        bus = EventBus()
        event = Event.create(
            EventType.VISITOR, "test",
            {"visitor_id": "V1", "museum_id": "MET", "action": "enter"},
        )
        ok1, _ = bus.publish(event)
        ok2, reason = bus.publish(event)  # same event_id

        if ok1 and not ok2 and reason == "duplicate_event":
            self._pass("T4: Event Idempotency",
                       "Duplicate event rejected on second publish")
        else:
            self._fail("T4: Event Idempotency",
                       f"ok1={ok1}, ok2={ok2}, reason={reason}")

    # ── T5: Schema Validation ──
    def t5_schema_validation(self):
        """Verify malformed events are rejected."""
        bus = EventBus()
        # Missing required field 'action'
        event = Event.create(
            EventType.VISITOR, "test",
            {"visitor_id": "V1", "museum_id": "MET"},  # missing 'action'
        )
        ok, reason = bus.publish(event)

        if not ok and "schema_violation" in reason and "action" in reason:
            self._pass("T5: Schema Validation",
                       f"Malformed event rejected: {reason}")
        else:
            self._fail("T5: Schema Validation",
                       f"Expected rejection, got ok={ok}, reason={reason}")

    # ── T6: Cross-Agent Mutation Validation ──
    def t6_cross_agent_mutation(self):
        """Verify that state writes are schema-validated per section."""
        sm = StateManager()
        # Try to write to BEHAVIORAL section without required 'state' field
        ok, v, reason = sm.commit(
            StateSection.BEHAVIORAL, "test_v",
            {"visitor_id": "test_v", "confidence": 0.8},  # missing 'state'
            writer="D_rogue",
        )

        if not ok and "schema_violation" in reason:
            self._pass("T6: Cross-Agent Mutation Validation",
                       f"Invalid write rejected: {reason}")
        else:
            self._fail("T6: Cross-Agent Mutation Validation",
                       f"Expected rejection, got ok={ok}")

    # ── T7: DAG Cycle Detection ──
    def t7_dag_cycle_detection(self):
        """Verify topological sort succeeds (no cycles in the DAG)."""
        try:
            order = topological_sort()
            if len(order) == len(AgentID):
                self._pass("T7: DAG Cycle Detection",
                           f"Topological sort: {[a.value for a in order]}")
            else:
                self._fail("T7: DAG Cycle Detection",
                           f"Only {len(order)}/{len(AgentID)} agents sorted")
        except ValueError as e:
            self._fail("T7: DAG Cycle Detection", str(e))

    # ── T8: Processing Order Enforcement ──
    def t8_processing_order(self):
        """Verify D2 is processed before D1, D1 before D3, D5 before D8."""
        order = topological_sort()
        order_idx = {a: i for i, a in enumerate(order)}

        checks = [
            (AgentID.D2, AgentID.D1, "D2 before D1"),
            (AgentID.D1, AgentID.D3, "D1 before D3"),
            (AgentID.D5, AgentID.D8, "D5 before D8"),
            (AgentID.D5, AgentID.D7, "D5 before D7"),
            (AgentID.D4, AgentID.D10, "D4 before D10"),
        ]
        failures = []
        for upstream, downstream, label in checks:
            if order_idx[upstream] >= order_idx[downstream]:
                failures.append(label)

        if not failures:
            self._pass("T8: Processing Order Enforcement",
                       "All DAG ordering constraints satisfied")
        else:
            self._fail("T8: Processing Order Enforcement",
                       f"Violated: {failures}")

    # ── Report ──
    def render(self):
        print()
        print(f"  {BOLD}Hard-Fail Test Suite (8 tests):{RESET}")
        print(f"  {'─' * 85}")
        passed = 0
        for name, ok, detail in self.results:
            icon = f"{GREEN}PASS{RESET}" if ok else f"{BG_RED}{WHITE}FAIL{RESET}"
            print(f"    {icon}  {name}")
            if detail:
                print(f"           {DIM}{detail[:80]}{RESET}")
            if ok:
                passed += 1
        print(f"  {'─' * 85}")
        all_pass = passed == len(self.results)
        color = GREEN if all_pass else RED
        print(f"    {color}{BOLD}{passed}/{len(self.results)} passed{RESET}")
        print()
        return all_pass


# ─────────────────────────────────────────────
# §5  CYCLE RESULT & RENDERER
# ─────────────────────────────────────────────

@dataclass
class CycleResult:
    cycle: int
    events_published: int
    events_delivered: int
    agent_invocations: int
    state_reads: int
    state_writes: int
    state_conflicts: int
    circuits_healthy: bool
    hard_fails: int
    notes: list[str] = field(default_factory=list)


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D11 — Central Intelligence Orchestrator{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Museums: {len(MUSEUMS)}  |  "
          f"Agents: {len(AgentID)}  |  DAG edges: {len(DAG_EDGES)}  |  "
          f"Event types: {len(EventType)}{RESET}")

    order = topological_sort()
    print(f"{DIM}  Processing order: {' → '.join(a.value for a in order)}{RESET}")
    print(f"{DIM}  DAG: ", end="")
    for u, d in DAG_EDGES:
        print(f"{u.value}→{d.value}  ", end="")
    print(f"{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 96}{RESET}")
    print()


def render_cycle(r: CycleResult):
    conflict_tag = f"  {YELLOW}conflicts={r.state_conflicts}{RESET}" if r.state_conflicts else ""
    health_tag = f"{GREEN}healthy{RESET}" if r.circuits_healthy else f"{RED}TRIPPED{RESET}"

    print(f"  {BOLD}CYCLE {r.cycle:02d}{RESET}  │  "
          f"events={r.events_published:3d}  delivered={r.events_delivered:3d}  "
          f"agents={r.agent_invocations:3d}  "
          f"r/w={r.state_reads}/{r.state_writes}"
          f"{conflict_tag}  circuits={health_tag}")

    for note in r.notes:
        print(f"    {DIM}↳ {note}{RESET}")

    if r.hard_fails > 0:
        print(f"    {BG_RED}{WHITE}{BOLD}⚠ {r.hard_fails} HARD FAIL(S){RESET}")

    print(f"  {DIM}{'─' * 92}{RESET}")


def render_dashboard(
    all_results: list[CycleResult],
    orch: Orchestrator,
    bus: EventBus,
    state: StateManager,
    processors: AgentProcessors,
    elapsed: float,
    test_suite_passed: bool,
):
    print()
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print(f"{BOLD}{WHITE}  CENTRAL INTELLIGENCE — ORCHESTRATOR DASHBOARD{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print()

    # ── Event Bus Summary ──
    diag = bus.diagnostics()
    print(f"  {BOLD}Event Bus:{RESET}")
    print(f"    Published:          {diag['total_published']}")
    print(f"    Delivered:          {GREEN}{diag['total_delivered']}{RESET}")
    print(f"    Schema rejections:  {YELLOW}{diag['total_rejected_schema']}{RESET}")
    print(f"    Duplicate rejections: {YELLOW}{diag['total_rejected_duplicate']}{RESET}")
    print(f"    Delivery failures:  {RED if diag['total_delivery_failures'] else DIM}{diag['total_delivery_failures']}{RESET}")
    print(f"    Dead letter queue:  {diag['dead_letter_queue_size']}")
    print()

    # ── Event Type Distribution ──
    print(f"  {BOLD}Event Distribution:{RESET}")
    for et in EventType:
        count = bus.event_count(et)
        if count > 0:
            pct = count / max(1, diag['total_published']) * 100
            print(f"    {CYAN}{et.value:22s}{RESET}  {bar(pct / 100, 14)}  {count:4d} ({pct:4.1f}%)")
    print()

    # ── State Manager ──
    sm_diag = state.diagnostics()
    print(f"  {BOLD}State Manager:{RESET}")
    print(f"    Total entries:     {sm_diag['total_entries']}")
    print(f"    Total reads:       {sm_diag['total_reads']}")
    print(f"    Total writes:      {sm_diag['total_writes']}")
    print(f"    Write conflicts:   {YELLOW if sm_diag['total_conflicts'] else DIM}{sm_diag['total_conflicts']}{RESET}")
    print(f"    Schema errors:     {RED if sm_diag['total_schema_errors'] else DIM}{sm_diag['total_schema_errors']}{RESET}")
    print(f"    Data race fails:   {sm_diag['hard_fail_count']}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if sm_diag['hard_fail_count'] == 0 else '→ ' + RED + 'VIOLATION' + RESET}")

    print()
    print(f"    {BOLD}State Sections:{RESET}")
    for section, count in state.section_summary().items():
        print(f"      {section:20s}  {count:3d} entries")
    print()

    # ── Agent Performance ──
    print(f"  {BOLD}Agent Performance:{RESET}")
    print(f"    {'Agent':28s} {'Invoked':>8s} {'Success':>8s} {'Failed':>8s} {'Circuit':>10s}")
    print(f"    {'─' * 68}")
    orch_diag = orch.diagnostics()
    for aid_str, stats in orch_diag["agent_stats"].items():
        inv = stats["invocations"]
        suc = stats["successes"]
        fail = stats["failures"]
        circuit = stats["circuit"]
        c_color = GREEN if circuit == "closed" else RED
        print(f"    {CYAN}{aid_str:28s}{RESET} {inv:>8d} {GREEN}{suc:>8d}{RESET} "
              f"{RED if fail else DIM}{fail:>8d}{RESET} {c_color}{circuit:>10s}{RESET}")
    print()

    # ── Processing DAG ──
    print(f"  {BOLD}Processing DAG:{RESET}")
    print(f"    Order: {' → '.join(orch_diag['processing_order'])}")
    print(f"    Edges: ", end="")
    for u, d in orch_diag["dag_edges"]:
        print(f"{u}→{d}  ", end="")
    print()
    print()

    # ── Circuit Breaker Status ──
    print(f"  {BOLD}Circuit Breakers:{RESET}")
    all_healthy = orch.all_circuits_healthy()
    for aid_str, cb in orch.circuit_status().items():
        state_str = cb["state"]
        color = GREEN if state_str == "closed" else RED
        rejected = cb["rejected"]
        reason = cb["reason"]
        line = f"    {color}{aid_str:28s}  {state_str:10s}{RESET}"
        if rejected:
            line += f"  {YELLOW}rejected={rejected}{RESET}"
        if reason:
            line += f"  {DIM}{reason[:40]}{RESET}"
        print(line)
    print(f"    {'─' * 68}")
    print(f"    All healthy: {GREEN + 'YES' + RESET if all_healthy else RED + 'NO' + RESET}")
    print()

    # ── Near Misses & Conflicts ──
    near_misses = state.near_misses()
    conflicts = state.conflicts()
    print(f"  {BOLD}Concurrency Safety:{RESET}")
    print(f"    Near-miss reads (safe): {len(near_misses)}")
    print(f"    Write conflicts caught: {len(conflicts)}")
    print()

    # ── Aggregate Totals ──
    total_events = sum(r.events_published for r in all_results)
    total_delivered = sum(r.events_delivered for r in all_results)
    total_invocations = sum(r.agent_invocations for r in all_results)
    total_hard_fails = sum(r.hard_fails for r in all_results)

    print(f"  {BOLD}Simulation Totals:{RESET}")
    print(f"    Cycles:            {NUM_CYCLES}")
    print(f"    Events published:  {total_events}")
    print(f"    Events delivered:  {total_delivered}")
    print(f"    Agent invocations: {total_invocations}")
    print(f"    Hard fails:        {total_hard_fails}  "
          f"{'→ ' + GREEN + 'ALL CLEAR' + RESET if total_hard_fails == 0 else '→ ' + RED + 'FLAGGED' + RESET}")
    print()

    # ── Overall Verdict ──
    print(f"  {BOLD}Overall Verdict:{RESET}")
    sim_ok = total_hard_fails == 0 and all_healthy
    print(f"    Simulation:  {'→ ' + GREEN + BOLD + 'PASS' + RESET if sim_ok else '→ ' + RED + BOLD + 'FAIL' + RESET}")
    print(f"    Test suite:  {'→ ' + GREEN + BOLD + 'PASS' + RESET if test_suite_passed else '→ ' + RED + BOLD + 'FAIL' + RESET}")
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print()


# ─────────────────────────────────────────────
# §6  MAIN LOOP — 30 CYCLES + TEST SUITE
# ─────────────────────────────────────────────

def run_engine():
    render_header()

    bus = EventBus()
    state_mgr = StateManager()
    orch = Orchestrator(bus, state_mgr, seed=42)
    processors = AgentProcessors(seed=42)
    gen = EventGenerator(seed=99)

    # Register all processors
    orch.register_processor(AgentID.D1, processors.d1_processor)
    orch.register_processor(AgentID.D2, processors.d2_processor)
    orch.register_processor(AgentID.D3, processors.d3_processor)
    orch.register_processor(AgentID.D4, processors.d4_processor)
    orch.register_processor(AgentID.D5, processors.d5_processor)
    orch.register_processor(AgentID.D6, processors.d6_processor)
    orch.register_processor(AgentID.D7, processors.d7_processor)
    orch.register_processor(AgentID.D8, processors.d8_processor)
    orch.register_processor(AgentID.D9, processors.d9_processor)
    orch.register_processor(AgentID.D10, processors.d10_processor)

    # Initialize museum state
    for mid, info in MUSEUMS.items():
        state_mgr.commit(
            StateSection.MUSEUM, mid,
            {"museum_id": mid, "name": info["name"],
             "exhibits": info["exhibits"]},
            writer="init",
        )

    # D6 initial offline state
    processors.d6_processor(
        Event.create(EventType.VISITOR, "init", {"visitor_id": "_", "museum_id": "_", "action": "init"}),
        {}, state_mgr, bus,
    )

    all_results: list[CycleResult] = []
    t0 = time.perf_counter()

    for cycle in range(NUM_CYCLES):
        # Snapshot metrics before
        reads_before = state_mgr.total_reads
        writes_before = state_mgr.total_writes
        conflicts_before = state_mgr.total_conflicts
        published_before = bus.total_published
        delivered_before = bus.total_delivered
        invocations_before = orch.total_agent_invocations
        hard_before = orch.total_hard_fails

        notes = []

        # Generate and process events
        events = gen.generate_cycle(cycle)
        for event in events:
            bus.publish(event)

        # Cycle delta
        reads_delta = state_mgr.total_reads - reads_before
        writes_delta = state_mgr.total_writes - writes_before
        conflicts_delta = state_mgr.total_conflicts - conflicts_before
        published_delta = bus.total_published - published_before
        delivered_delta = bus.total_delivered - delivered_before
        invocations_delta = orch.total_agent_invocations - invocations_before
        hard_delta = orch.total_hard_fails - hard_before

        if not orch.all_circuits_healthy():
            tripped = [
                aid.value for aid, node in orch.agents.items()
                if node.circuit.is_open()
            ]
            notes.append(f"circuits tripped: {tripped}")

        result = CycleResult(
            cycle=cycle,
            events_published=published_delta,
            events_delivered=delivered_delta,
            agent_invocations=invocations_delta,
            state_reads=reads_delta,
            state_writes=writes_delta,
            state_conflicts=conflicts_delta,
            circuits_healthy=orch.all_circuits_healthy(),
            hard_fails=hard_delta,
            notes=notes,
        )
        all_results.append(result)
        render_cycle(result)

    elapsed = time.perf_counter() - t0

    # ── Run Hard-Fail Test Suite ──
    test_suite = HardFailTestSuite()
    test_suite.run_all()
    test_passed = test_suite.render()

    render_dashboard(all_results, orch, bus, state_mgr, processors, elapsed, test_passed)


if __name__ == "__main__":
    run_engine()
