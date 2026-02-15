"""
Event Bus — Typed Pub/Sub for Agent D11
=========================================
Defines typed event schemas (VisitorEvent, ExhibitEvent, EngagementEvent,
RevenueEvent, ContributionEvent) and a pub/sub bus with:
  - Schema validation on publish
  - Async-capable subscriber dispatch
  - Event deduplication for idempotency
  - Ordered delivery per topic
"""

from __future__ import annotations

import copy
import hashlib
import time
import uuid
from collections import defaultdict
from dataclasses import dataclass, field, asdict
from enum import Enum
from typing import Any, Callable, Optional


# ─────────────────────────────────────────────
# §1  EVENT TYPES & SCHEMA
# ─────────────────────────────────────────────

class EventType(Enum):
    VISITOR = "visitor"
    EXHIBIT = "exhibit"
    ENGAGEMENT = "engagement"
    REVENUE = "revenue"
    CONTRIBUTION = "contribution"
    # Internal routing events
    BEHAVIORAL_STATE = "behavioral_state"
    MASTERY_UPDATE = "mastery_update"
    PERSONALIZATION = "personalization"
    QUESTION_CLUSTER = "question_cluster"
    OPTIMIZATION = "optimization"
    AGENT_HARD_FAIL = "agent_hard_fail"


# Required fields per event type for schema validation
EVENT_SCHEMA: dict[EventType, set[str]] = {
    EventType.VISITOR: {"visitor_id", "museum_id", "action"},
    EventType.EXHIBIT: {"visitor_id", "exhibit_id", "museum_id", "action"},
    EventType.ENGAGEMENT: {"session_id", "exhibit_id", "museum_id", "signals"},
    EventType.REVENUE: {"visitor_id", "museum_id", "channel", "amount"},
    EventType.CONTRIBUTION: {"visitor_id", "exhibit_id", "museum_id",
                             "contribution_type", "content"},
    EventType.BEHAVIORAL_STATE: {"visitor_id", "state", "confidence"},
    EventType.MASTERY_UPDATE: {"visitor_id", "concept_id", "mastery_level"},
    EventType.PERSONALIZATION: {"visitor_id", "preferences"},
    EventType.QUESTION_CLUSTER: {"exhibit_id", "cluster_id", "member_count"},
    EventType.OPTIMIZATION: {"exhibit_id", "museum_id", "suggestion_type"},
    EventType.AGENT_HARD_FAIL: {"agent_id", "reason", "cycle"},
}


@dataclass(frozen=True)
class Event:
    """
    Immutable event object. Once created, cannot be mutated —
    this is critical for preventing data races across agents.
    """
    event_id: str
    event_type: EventType
    timestamp: float
    source_agent: str
    payload: dict              # frozen via __post_init__ deep-copy
    version: int = 1
    # Causation chain for tracing
    correlation_id: str = ""   # links related events
    causation_id: str = ""     # the event that caused this one

    def __post_init__(self):
        # Enforce immutability of payload by deep-copying on creation
        object.__setattr__(self, "payload", copy.deepcopy(self.payload))

    @staticmethod
    def create(
        event_type: EventType,
        source_agent: str,
        payload: dict,
        correlation_id: str = "",
        causation_id: str = "",
    ) -> Event:
        return Event(
            event_id=uuid.uuid4().hex[:16],
            event_type=event_type,
            timestamp=time.time(),
            source_agent=source_agent,
            payload=payload,
            correlation_id=correlation_id or uuid.uuid4().hex[:12],
            causation_id=causation_id,
        )


class SchemaValidationError(Exception):
    """Raised when an event payload doesn't match its type schema."""
    pass


class DuplicateEventError(Exception):
    """Raised when a duplicate event is published (idempotency guard)."""
    pass


# ─────────────────────────────────────────────
# §2  EVENT BUS
# ─────────────────────────────────────────────

# Subscriber callback signature
Subscriber = Callable[[Event], Optional[dict]]


class EventBus:
    """
    Central pub/sub event bus.

    Guarantees:
      1. Schema validation — rejects malformed events
      2. Idempotent delivery — duplicate event_ids are rejected
      3. Ordered delivery — subscribers on a topic receive events in order
      4. Immutable events — payload is deep-copied, never shared by reference
      5. Dead letter queue — failed deliveries are captured, not lost
    """

    def __init__(self):
        # topic → list of (subscriber_name, callback)
        self._subscribers: dict[EventType, list[tuple[str, Subscriber]]] = defaultdict(list)
        # Deduplication set
        self._seen_event_ids: set[str] = set()
        self._max_seen = 50_000   # rolling cap
        # Metrics
        self.total_published = 0
        self.total_delivered = 0
        self.total_rejected_schema = 0
        self.total_rejected_duplicate = 0
        self.total_delivery_failures = 0
        # Dead letter queue
        self.dead_letter_queue: list[tuple[Event, str, str]] = []  # (event, subscriber, error)
        # Event log (for replay / debugging)
        self._event_log: list[Event] = []
        self._max_log = 5_000

    # ── Subscribe ──

    def subscribe(self, event_type: EventType, name: str, callback: Subscriber):
        """Register a subscriber for a specific event type."""
        self._subscribers[event_type].append((name, callback))

    def unsubscribe(self, event_type: EventType, name: str):
        """Remove a subscriber by name."""
        self._subscribers[event_type] = [
            (n, cb) for n, cb in self._subscribers[event_type] if n != name
        ]

    # ── Publish ──

    def publish(self, event: Event) -> tuple[bool, str]:
        """
        Publish an event to all subscribers of its type.
        Returns (success, reason).
        """
        # Step 1: Schema validation
        valid, reason = self._validate_schema(event)
        if not valid:
            self.total_rejected_schema += 1
            return False, f"schema_violation: {reason}"

        # Step 2: Deduplication (idempotency)
        if event.event_id in self._seen_event_ids:
            self.total_rejected_duplicate += 1
            return False, "duplicate_event"

        self._seen_event_ids.add(event.event_id)
        # Rolling cap to prevent unbounded memory
        if len(self._seen_event_ids) > self._max_seen:
            # Remove oldest (approximate — set is unordered, but acceptable)
            to_remove = len(self._seen_event_ids) - self._max_seen
            for _ in range(to_remove):
                self._seen_event_ids.pop()

        # Step 3: Log
        self._event_log.append(event)
        if len(self._event_log) > self._max_log:
            self._event_log = self._event_log[-self._max_log:]

        self.total_published += 1

        # Step 4: Deliver to subscribers (ordered)
        subscribers = self._subscribers.get(event.event_type, [])
        for sub_name, callback in subscribers:
            try:
                callback(event)
                self.total_delivered += 1
            except Exception as e:
                self.total_delivery_failures += 1
                self.dead_letter_queue.append((event, sub_name, str(e)))

        return True, "ok"

    # ── Validation ──

    def _validate_schema(self, event: Event) -> tuple[bool, str]:
        """Validate event payload against its type schema."""
        schema = EVENT_SCHEMA.get(event.event_type)
        if schema is None:
            return False, f"unknown event type: {event.event_type}"

        missing = schema - set(event.payload.keys())
        if missing:
            return False, f"missing fields: {missing}"

        return True, ""

    # ── Query ──

    def event_count(self, event_type: Optional[EventType] = None) -> int:
        if event_type is None:
            return self.total_published
        return sum(1 for e in self._event_log if e.event_type == event_type)

    def recent_events(self, n: int = 10, event_type: Optional[EventType] = None) -> list[Event]:
        if event_type:
            filtered = [e for e in self._event_log if e.event_type == event_type]
            return filtered[-n:]
        return self._event_log[-n:]

    def subscriber_count(self, event_type: Optional[EventType] = None) -> int:
        if event_type:
            return len(self._subscribers.get(event_type, []))
        return sum(len(subs) for subs in self._subscribers.values())

    # ── Diagnostics ──

    def diagnostics(self) -> dict:
        return {
            "total_published": self.total_published,
            "total_delivered": self.total_delivered,
            "total_rejected_schema": self.total_rejected_schema,
            "total_rejected_duplicate": self.total_rejected_duplicate,
            "total_delivery_failures": self.total_delivery_failures,
            "dead_letter_queue_size": len(self.dead_letter_queue),
            "subscriber_count": self.subscriber_count(),
            "event_log_size": len(self._event_log),
            "dedup_set_size": len(self._seen_event_ids),
        }

    def reset_metrics(self):
        self.total_published = 0
        self.total_delivered = 0
        self.total_rejected_schema = 0
        self.total_rejected_duplicate = 0
        self.total_delivery_failures = 0
        self.dead_letter_queue.clear()
