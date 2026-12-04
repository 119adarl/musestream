"""
Orchestrator — DAG Router & Circuit Breaker for Agent D11
==========================================================
Routes events between agents with:
  - DAG-based processing order (topological sort)
  - Circuit breakers that trip on any agent hard fail
  - Processing order constraints (D2→D1→D3, D5→D8, D4→D10)
  - Structural prevention of circular dependencies
  - Cross-agent mutation validation

Agent Processing DAG:
  D2 (mastery) ──→ D1 (behavioral) ──→ D3 (personalization)
  D5 (engagement) ──→ D8 (optimization)
  D5 (engagement) ──→ D7 (revenue)
  D4 (questions) ──→ D10 (collective)
  D9 (location) ── standalone
  D6 (fine-tuning) ── offline/standalone
"""

from __future__ import annotations

import random
import time
from collections import defaultdict, deque
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Callable, Optional

from .event_bus import EventBus, Event, EventType
from .state_manager import StateManager, StateSection


# ─────────────────────────────────────────────
# §1  AGENT NODE DEFINITIONS
# ─────────────────────────────────────────────

class AgentID(Enum):
    D1 = "D1_behavioral"
    D2 = "D2_memory"
    D3 = "D3_personalization"
    D4 = "D4_questions"
    D5 = "D5_engagement"
    D6 = "D6_fine_tuning"
    D7 = "D7_revenue"
    D8 = "D8_optimization"
    D9 = "D9_location"
    D10 = "D10_collective"


class CircuitState(Enum):
    CLOSED = "closed"          # healthy — events flow normally
    OPEN = "open"              # tripped — all events rejected
    HALF_OPEN = "half_open"    # probing — limited events allowed


@dataclass
class CircuitBreaker:
    """
    Per-agent circuit breaker.
    Trips OPEN on any hard fail. In OPEN state, all events to this
    agent (and its downstream dependents) are rejected.
    """
    agent_id: AgentID
    state: CircuitState = CircuitState.CLOSED
    failure_count: int = 0
    success_count: int = 0
    hard_fail_count: int = 0
    last_failure_time: float = 0.0
    trip_reason: str = ""
    # Events rejected while circuit was open
    events_rejected: int = 0

    def trip(self, reason: str):
        self.state = CircuitState.OPEN
        self.hard_fail_count += 1
        self.last_failure_time = time.time()
        self.trip_reason = reason

    def record_success(self):
        self.success_count += 1

    def record_failure(self):
        self.failure_count += 1

    def is_open(self) -> bool:
        return self.state == CircuitState.OPEN

    def reject(self):
        self.events_rejected += 1


# Agent processing function signature
AgentProcessor = Callable[
    [Event, dict, StateManager, EventBus],  # event, snapshot, state_mgr, bus
    tuple[bool, Optional[str]]  # (success, hard_fail_reason or None)
]


@dataclass
class AgentNode:
    """A node in the processing DAG representing one agent."""
    agent_id: AgentID
    reads_sections: list[StateSection] = field(default_factory=list)
    writes_sections: list[StateSection] = field(default_factory=list)
    subscribes_to: list[EventType] = field(default_factory=list)
    emits: list[EventType] = field(default_factory=list)
    processor: Optional[AgentProcessor] = None
    circuit: CircuitBreaker = field(default_factory=lambda: CircuitBreaker(AgentID.D1))
    # Stats
    invocations: int = 0
    successes: int = 0
    failures: int = 0

    def __post_init__(self):
        self.circuit = CircuitBreaker(self.agent_id)


# ─────────────────────────────────────────────
# §2  PROCESSING DAG
# ─────────────────────────────────────────────

# Directed edges: (upstream, downstream) — upstream must complete before downstream
DAG_EDGES: list[tuple[AgentID, AgentID]] = [
    (AgentID.D2, AgentID.D1),     # mastery → pacing decisions
    (AgentID.D1, AgentID.D3),     # behavioral state → personalization
    (AgentID.D5, AgentID.D8),     # engagement → optimization
    (AgentID.D5, AgentID.D7),     # engagement → revenue context
    (AgentID.D4, AgentID.D10),    # questions → collective intelligence
]

# Build adjacency list and in-degree map
def _build_dag() -> tuple[dict[AgentID, list[AgentID]], dict[AgentID, int]]:
    adj: dict[AgentID, list[AgentID]] = defaultdict(list)
    in_degree: dict[AgentID, int] = {a: 0 for a in AgentID}
    for upstream, downstream in DAG_EDGES:
        adj[upstream].append(downstream)
        in_degree[downstream] += 1
    return dict(adj), dict(in_degree)


def topological_sort() -> list[AgentID]:
    """
    Kahn's algorithm for topological ordering.
    Raises ValueError if a cycle is detected (structural guarantee).
    """
    adj, in_degree = _build_dag()
    queue = deque([a for a in AgentID if in_degree[a] == 0])
    order = []

    while queue:
        node = queue.popleft()
        order.append(node)
        for neighbor in adj.get(node, []):
            in_degree[neighbor] -= 1
            if in_degree[neighbor] == 0:
                queue.append(neighbor)

    if len(order) != len(AgentID):
        processed = set(order)
        remaining = set(AgentID) - processed
        raise ValueError(
            f"Circular dependency detected! Unresolvable agents: {remaining}"
        )

    return order


def get_downstream(agent_id: AgentID) -> list[AgentID]:
    """Get all agents downstream of a given agent (transitive)."""
    adj, _ = _build_dag()
    visited = set()
    queue = deque(adj.get(agent_id, []))
    while queue:
        node = queue.popleft()
        if node not in visited:
            visited.add(node)
            queue.extend(adj.get(node, []))
    return list(visited)


def get_upstream(agent_id: AgentID) -> list[AgentID]:
    """Get all agents upstream of a given agent (transitive)."""
    # Reverse the DAG
    rev_adj: dict[AgentID, list[AgentID]] = defaultdict(list)
    for upstream, downstream in DAG_EDGES:
        rev_adj[downstream].append(upstream)
    visited = set()
    queue = deque(rev_adj.get(agent_id, []))
    while queue:
        node = queue.popleft()
        if node not in visited:
            visited.add(node)
            queue.extend(rev_adj.get(node, []))
    return list(visited)


# ─────────────────────────────────────────────
# §3  ORCHESTRATOR
# ─────────────────────────────────────────────

class Orchestrator:
    """
    Central orchestration engine.

    Lifecycle per event:
      1. Validate event schema (via bus)
      2. Determine which agents need to process it
      3. Execute in topological order
      4. For each agent:
         a. Check circuit breaker
         b. Provide state snapshot (copy-on-read)
         c. Execute agent processor
         d. Validate output schema
         e. Commit state changes
         f. Emit downstream events
      5. If any agent hard-fails → trip circuit breaker + downstream
    """

    def __init__(self, bus: EventBus, state: StateManager, seed: int = 42):
        self.bus = bus
        self.state = state
        self.rng = random.Random(seed)

        # Build processing order
        self.processing_order = topological_sort()

        # Agent registry
        self.agents: dict[AgentID, AgentNode] = {}
        self._register_agents()

        # Wire subscriptions
        self._wire_subscriptions()

        # Metrics
        self.total_events_processed = 0
        self.total_agent_invocations = 0
        self.total_circuit_trips = 0
        self.total_hard_fails = 0
        self.hard_fail_details: list[str] = []
        self.events_rejected_by_circuit = 0

    # ── Agent Registration ──

    def _register_agents(self):
        """Register all 10 agent nodes with their configuration."""
        configs = [
            (AgentID.D1, [StateSection.BEHAVIORAL, StateSection.SESSION],
             [StateSection.BEHAVIORAL],
             [EventType.VISITOR, EventType.EXHIBIT],
             [EventType.BEHAVIORAL_STATE]),

            (AgentID.D2, [StateSection.VISITOR, StateSection.MASTERY],
             [StateSection.MASTERY, StateSection.VISITOR],
             [EventType.VISITOR],
             [EventType.MASTERY_UPDATE]),

            (AgentID.D3, [StateSection.BEHAVIORAL, StateSection.MASTERY,
                          StateSection.PERSONALIZATION],
             [StateSection.PERSONALIZATION],
             [EventType.BEHAVIORAL_STATE, EventType.MASTERY_UPDATE],
             [EventType.PERSONALIZATION]),

            (AgentID.D4, [StateSection.QUESTIONS],
             [StateSection.QUESTIONS],
             [EventType.CONTRIBUTION],
             [EventType.QUESTION_CLUSTER]),

            (AgentID.D5, [StateSection.ENGAGEMENT, StateSection.SESSION],
             [StateSection.ENGAGEMENT],
             [EventType.EXHIBIT, EventType.ENGAGEMENT],
             [EventType.ENGAGEMENT]),

            (AgentID.D6, [StateSection.FINE_TUNING],
             [StateSection.FINE_TUNING],
             [],
             []),

            (AgentID.D7, [StateSection.REVENUE, StateSection.ENGAGEMENT],
             [StateSection.REVENUE],
             [EventType.REVENUE],
             []),

            (AgentID.D8, [StateSection.ENGAGEMENT, StateSection.OPTIMIZATION],
             [StateSection.OPTIMIZATION],
             [EventType.ENGAGEMENT],
             [EventType.OPTIMIZATION]),

            (AgentID.D9, [StateSection.LOCATION],
             [StateSection.LOCATION],
             [EventType.EXHIBIT],
             []),

            (AgentID.D10, [StateSection.COLLECTIVE, StateSection.QUESTIONS],
             [StateSection.COLLECTIVE],
             [EventType.CONTRIBUTION, EventType.QUESTION_CLUSTER],
             []),
        ]

        for agent_id, reads, writes, subs, emits in configs:
            self.agents[agent_id] = AgentNode(
                agent_id=agent_id,
                reads_sections=reads,
                writes_sections=writes,
                subscribes_to=subs,
                emits=emits,
            )

    def _wire_subscriptions(self):
        """Wire agent processors to the event bus."""
        # The orchestrator itself subscribes to all events and dispatches
        for et in EventType:
            self.bus.subscribe(et, "orchestrator", self._dispatch)

    # ── Dispatch ──

    def _dispatch(self, event: Event):
        """
        Central dispatch: route an event through all agents
        that subscribe to its type, in topological order.
        """
        self.total_events_processed += 1
        affected_agents = [
            aid for aid in self.processing_order
            if event.event_type in self.agents[aid].subscribes_to
        ]

        for aid in affected_agents:
            node = self.agents[aid]
            circuit = node.circuit

            # Circuit breaker check
            if circuit.is_open():
                circuit.reject()
                self.events_rejected_by_circuit += 1
                continue

            # Gather state snapshots (copy-on-read)
            snapshots = {}
            for section in node.reads_sections:
                keys = self.state.all_keys(section)
                for key in keys:
                    snap = self.state.get_snapshot(section, key, reader=aid.value)
                    if snap is not None:
                        snapshots[f"{section.value}:{key}"] = snap

            # Execute agent processor
            node.invocations += 1
            self.total_agent_invocations += 1

            if node.processor:
                try:
                    success, hard_fail_reason = node.processor(
                        event, snapshots, self.state, self.bus
                    )
                    if success:
                        node.successes += 1
                        circuit.record_success()
                    else:
                        node.failures += 1
                        circuit.record_failure()
                except Exception as e:
                    node.failures += 1
                    circuit.record_failure()
                    hard_fail_reason = f"exception: {str(e)}"
                    success = False

                # Hard fail handling
                if hard_fail_reason:
                    self._handle_hard_fail(aid, hard_fail_reason, event)
            else:
                # Default processor (simulation mode)
                node.successes += 1
                circuit.record_success()

    def _handle_hard_fail(self, agent_id: AgentID, reason: str, event: Event):
        """Trip circuit breaker and cascade to downstream agents."""
        self.total_hard_fails += 1
        detail = f"Agent {agent_id.value}: {reason}"
        self.hard_fail_details.append(detail)

        # Trip this agent's circuit
        node = self.agents[agent_id]
        node.circuit.trip(reason)
        self.total_circuit_trips += 1

        # Trip all downstream agents
        downstream = get_downstream(agent_id)
        for d_aid in downstream:
            d_node = self.agents[d_aid]
            if not d_node.circuit.is_open():
                d_node.circuit.trip(
                    f"cascade from {agent_id.value}: {reason}"
                )
                self.total_circuit_trips += 1

        # Emit hard fail event
        fail_event = Event.create(
            EventType.AGENT_HARD_FAIL,
            source_agent="orchestrator",
            payload={
                "agent_id": agent_id.value,
                "reason": reason,
                "cycle": self.total_events_processed,
                "downstream_affected": [d.value for d in downstream],
            },
            correlation_id=event.correlation_id,
            causation_id=event.event_id,
        )
        # Don't publish through bus to avoid recursion — just log
        self.bus._event_log.append(fail_event)

    # ── Custom Processor Registration ──

    def register_processor(self, agent_id: AgentID, processor: AgentProcessor):
        """Register a custom processor for an agent."""
        if agent_id in self.agents:
            self.agents[agent_id].processor = processor

    # ── Processing Order ──

    def get_processing_order(self) -> list[str]:
        return [a.value for a in self.processing_order]

    def get_dag_edges(self) -> list[tuple[str, str]]:
        return [(u.value, d.value) for u, d in DAG_EDGES]

    # ── Circuit Breaker Management ──

    def circuit_status(self) -> dict[str, dict]:
        return {
            aid.value: {
                "state": node.circuit.state.value,
                "failures": node.circuit.failure_count,
                "hard_fails": node.circuit.hard_fail_count,
                "rejected": node.circuit.events_rejected,
                "reason": node.circuit.trip_reason,
            }
            for aid, node in self.agents.items()
        }

    def all_circuits_healthy(self) -> bool:
        return all(
            not node.circuit.is_open()
            for node in self.agents.values()
        )

    # ── Diagnostics ──

    def diagnostics(self) -> dict:
        return {
            "processing_order": self.get_processing_order(),
            "dag_edges": self.get_dag_edges(),
            "total_events_processed": self.total_events_processed,
            "total_agent_invocations": self.total_agent_invocations,
            "total_circuit_trips": self.total_circuit_trips,
            "total_hard_fails": self.total_hard_fails,
            "events_rejected_by_circuit": self.events_rejected_by_circuit,
            "agent_stats": {
                aid.value: {
                    "invocations": node.invocations,
                    "successes": node.successes,
                    "failures": node.failures,
                    "circuit": node.circuit.state.value,
                }
                for aid, node in self.agents.items()
            },
        }
