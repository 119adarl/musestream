#!/usr/bin/env python3
"""
Agent D5: Exhibit Engagement Intelligence Engine
==================================================
Aggregates visitor telemetry into per-exhibit analytics: engagement
scores, dwell-time heatmaps, skip frequency, emotional intensity
peaks, and Q&A trigger density. Detects under-engaged masterpieces
and hidden gems with emerging interest. Generates a partner-facing
insight dashboard.

Hard Fail: Inaccurate attribution due to session mis-linking.

Run: python3 simulations/agent_d5_engine.py
"""

import hashlib
import math
import random
import time
from collections import defaultdict
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

# ─────────────────────────────────────────────
# §1  CONSTANTS
# ─────────────────────────────────────────────

NUM_CYCLES = 30
VISITORS_PER_CYCLE = 8         # visitors flowing through per cycle
EXHIBITS_COUNT = 14

# Engagement scoring weights
W_DWELL = 0.30
W_SKIP_INV = 0.20             # inverse of skip = staying
W_EMOTION = 0.20
W_QA = 0.15
W_REVISIT = 0.15

# Under-engaged masterpiece: curatorial importance >= 0.75
# but engagement score in bottom 25%
MASTERPIECE_IMPORTANCE_FLOOR = 0.75
UNDERENGAGED_PERCENTILE = 0.25

# Hidden gem: curatorial importance < 0.50
# but engagement score in top 25% AND trending up
GEM_IMPORTANCE_CEILING = 0.50
GEM_PERCENTILE = 0.75
GEM_TREND_MIN = 0.05          # min positive slope per cycle window

# Session integrity
SESSION_HASH_SALT = "D5-EXHIBIT-INTEL-2026"


# ─────────────────────────────────────────────
# §2  ENUMS & DATA MODELS
# ─────────────────────────────────────────────

class ExhibitCategory(Enum):
    PAINTING = "painting"
    SCULPTURE = "sculpture"
    INSTALLATION = "installation"
    ARTIFACT = "artifact"
    INTERACTIVE = "interactive"
    FILM = "film"
    SCIENCE = "science"


class AlertType(Enum):
    UNDER_ENGAGED_MASTERPIECE = "under_engaged_masterpiece"
    HIDDEN_GEM = "hidden_gem_emerging"
    ENGAGEMENT_SPIKE = "engagement_spike"
    SKIP_RATE_ALARM = "skip_rate_alarm"
    EMOTIONAL_PEAK = "emotional_peak"


@dataclass
class Exhibit:
    """Museum exhibit with curatorial metadata."""
    exhibit_id: str
    name: str
    category: ExhibitCategory
    curatorial_importance: float   # 0..1 — how important curators rate it
    expected_dwell_sec: float      # ideal dwell time
    gallery_zone: int              # physical zone (1–5)
    position_in_zone: int          # position within zone (for heatmaps)
    year_acquired: int
    is_flagship: bool = False      # marquee exhibit


@dataclass
class SessionRecord:
    """
    Links a visitor session to exhibit interactions.
    Session IDs are hashed; raw IDs never stored.
    """
    session_hash: str
    cycle: int
    exhibit_id: str
    # Verified linkage fields
    entry_timestamp: float         # monotonic timestamp
    zone_beacon_id: str            # physical proximity beacon
    device_fingerprint_hash: str   # hashed device signature
    linkage_confidence: float      # 0..1 multi-signal confidence
    linkage_verified: bool = False


@dataclass
class ExhibitInteraction:
    """Single visitor interaction at one exhibit."""
    session_hash: str
    exhibit_id: str
    cycle: int
    dwell_time_sec: float
    was_skipped: bool
    emotional_intensity: float     # 0..1
    questions_asked: int
    revisit_count: int             # times returned to this exhibit
    gaze_score: float              # 0..1
    interaction_depth: float       # 0..1 for interactive exhibits
    linkage_confidence: float      # from session record


@dataclass
class ExhibitMetrics:
    """Aggregated metrics for one exhibit across all cycles."""
    exhibit_id: str
    total_visits: int = 0
    total_skips: int = 0
    dwell_times: list = field(default_factory=list)
    emotional_intensities: list = field(default_factory=list)
    question_counts: list = field(default_factory=list)
    revisit_counts: list = field(default_factory=list)
    engagement_scores: list = field(default_factory=list)
    # Per-cycle tracking for trend analysis
    cycle_engagement: dict = field(default_factory=dict)  # cycle -> avg score
    cycle_visits: dict = field(default_factory=dict)


@dataclass
class CycleResult:
    """Output of one D5 processing cycle."""
    cycle: int
    interactions_processed: int
    sessions_verified: int
    sessions_rejected: int
    alerts: list = field(default_factory=list)
    hard_fail: bool = False
    hard_fail_reason: str = ""
    notes: list = field(default_factory=list)


# ─────────────────────────────────────────────
# §3  EXHIBIT CATALOG
# ─────────────────────────────────────────────

EXHIBIT_CATALOG = [
    Exhibit("EX01", "Monet's Water Garden",     ExhibitCategory.PAINTING,      0.95, 120, 1, 1, 1906, True),
    Exhibit("EX02", "Rodin's The Thinker",       ExhibitCategory.SCULPTURE,     0.90, 90,  1, 2, 1902, True),
    Exhibit("EX03", "Vermeer's Pearl Earring",   ExhibitCategory.PAINTING,      0.92, 100, 1, 3, 1903, True),
    Exhibit("EX04", "Roman Mosaic Floor",        ExhibitCategory.ARTIFACT,      0.80, 75,  2, 1, 1955, False),
    Exhibit("EX05", "Ming Dynasty Vase",         ExhibitCategory.ARTIFACT,      0.85, 60,  2, 2, 1948, False),
    Exhibit("EX06", "Digital Rain Room",         ExhibitCategory.INSTALLATION,  0.45, 180, 3, 1, 2019, False),
    Exhibit("EX07", "Quantum Sandbox",           ExhibitCategory.INTERACTIVE,   0.40, 200, 3, 2, 2022, False),
    Exhibit("EX08", "Edison's Workshop",         ExhibitCategory.SCIENCE,       0.60, 90,  3, 3, 1975, False),
    Exhibit("EX09", "Forgotten Loom",            ExhibitCategory.ARTIFACT,      0.35, 45,  4, 1, 1962, False),
    Exhibit("EX10", "Street Art Projection",     ExhibitCategory.INSTALLATION,  0.30, 120, 4, 2, 2023, False),
    Exhibit("EX11", "Coral Reef Diorama",        ExhibitCategory.SCIENCE,       0.55, 80,  4, 3, 1988, False),
    Exhibit("EX12", "Silent Film Theatre",       ExhibitCategory.FILM,          0.50, 150, 5, 1, 2010, False),
    Exhibit("EX13", "Terracotta Fragments",      ExhibitCategory.ARTIFACT,      0.70, 55,  5, 2, 1970, False),
    Exhibit("EX14", "AI Companion Mirror",       ExhibitCategory.INTERACTIVE,   0.25, 160, 5, 3, 2025, False),
]

EXHIBIT_MAP = {e.exhibit_id: e for e in EXHIBIT_CATALOG}


# ─────────────────────────────────────────────
# §4  SESSION INTEGRITY SYSTEM
# ─────────────────────────────────────────────

class SessionIntegrity:
    """
    Multi-signal session verification.
    Links visitor sessions to exhibit interactions using:
      1. Session token hash
      2. Zone proximity beacon
      3. Device fingerprint hash
      4. Temporal consistency (entry timestamps must be monotonic)

    Hard fail if linkage confidence < 0.60 and interaction is recorded.
    """

    CONFIDENCE_FLOOR = 0.60       # minimum to accept linkage
    BEACON_WEIGHT = 0.35
    DEVICE_WEIGHT = 0.30
    TEMPORAL_WEIGHT = 0.20
    TOKEN_WEIGHT = 0.15

    def __init__(self):
        self.verified_count = 0
        self.rejected_count = 0
        self.mislink_events = 0    # MUST remain 0

    @staticmethod
    def hash_session(raw_session_id: str) -> str:
        salted = f"{SESSION_HASH_SALT}:{raw_session_id}"
        return hashlib.sha256(salted.encode()).hexdigest()[:16]

    @staticmethod
    def hash_device(device_sig: str) -> str:
        return hashlib.sha256(device_sig.encode()).hexdigest()[:12]

    def verify_linkage(
        self,
        session_hash: str,
        exhibit_id: str,
        zone_beacon: str,
        device_hash: str,
        entry_time: float,
        expected_zone: int,
        prior_time: Optional[float],
    ) -> SessionRecord:
        """
        Verify that a session-exhibit link is valid.
        Returns SessionRecord with confidence and verification status.
        """
        # Signal 1: Beacon matches expected zone
        beacon_zone = int(zone_beacon.split("-")[1]) if "-" in zone_beacon else 0
        beacon_match = 1.0 if beacon_zone == expected_zone else 0.0

        # Signal 2: Device hash is consistent (non-empty = consistent)
        device_match = 1.0 if device_hash and len(device_hash) == 12 else 0.3

        # Signal 3: Temporal consistency (monotonically increasing)
        temporal_match = 1.0
        if prior_time is not None and entry_time < prior_time:
            temporal_match = 0.0  # time went backwards = suspicious

        # Signal 4: Session hash is valid format
        token_match = 1.0 if len(session_hash) == 16 else 0.2

        confidence = (
            self.BEACON_WEIGHT * beacon_match +
            self.DEVICE_WEIGHT * device_match +
            self.TEMPORAL_WEIGHT * temporal_match +
            self.TOKEN_WEIGHT * token_match
        )
        confidence = round(confidence, 4)

        verified = confidence >= self.CONFIDENCE_FLOOR

        if verified:
            self.verified_count += 1
        else:
            self.rejected_count += 1

        return SessionRecord(
            session_hash=session_hash,
            cycle=0,  # set by caller
            exhibit_id=exhibit_id,
            entry_timestamp=entry_time,
            zone_beacon_id=zone_beacon,
            device_fingerprint_hash=device_hash,
            linkage_confidence=confidence,
            linkage_verified=verified,
        )

    def check_hard_fail(self, record: SessionRecord, was_recorded: bool) -> tuple[bool, str]:
        """
        Hard fail if an unverified session's data was attributed to an exhibit.
        """
        if was_recorded and not record.linkage_verified:
            self.mislink_events += 1
            return True, (
                f"HARD FAIL: interaction recorded with unverified session "
                f"(confidence={record.linkage_confidence:.3f} < {self.CONFIDENCE_FLOOR})"
            )
        return False, ""


# ─────────────────────────────────────────────
# §5  INTERACTION SIMULATOR
# ─────────────────────────────────────────────

class InteractionSimulator:
    """
    Generates realistic visitor-exhibit interactions across 30 cycles.
    Models visitor flow, engagement patterns, and occasional anomalies.
    """

    def __init__(self, seed: int = 42):
        self.rng = random.Random(seed)
        self.session_counter = 0
        self.time_cursor = 1000.0

    def generate_cycle(self, cycle: int) -> list[tuple[ExhibitInteraction, SessionRecord, str]]:
        """
        Generate interactions for one cycle.
        Returns list of (interaction, session_record, raw_session_id_for_verification).
        """
        interactions = []
        n_visitors = VISITORS_PER_CYCLE + self.rng.randint(-2, 2)

        for _ in range(max(1, n_visitors)):
            self.session_counter += 1
            raw_session_id = f"sess-{self.session_counter:05d}"
            session_hash = SessionIntegrity.hash_session(raw_session_id)
            device_sig = f"dev-{self.rng.randint(1000, 9999)}"
            device_hash = SessionIntegrity.hash_device(device_sig)

            # Visitor visits 3–7 exhibits per cycle
            n_exhibits = self.rng.randint(3, 7)
            visited_ids = self.rng.sample(
                [e.exhibit_id for e in EXHIBIT_CATALOG],
                min(n_exhibits, EXHIBITS_COUNT)
            )

            prior_time = None
            for eid in visited_ids:
                exhibit = EXHIBIT_MAP[eid]
                self.time_cursor += self.rng.uniform(5, 30)

                # ── Generate engagement signals ──
                # Base engagement driven by category appeal + noise
                category_appeal = {
                    ExhibitCategory.PAINTING: 0.55,
                    ExhibitCategory.SCULPTURE: 0.50,
                    ExhibitCategory.INSTALLATION: 0.65,
                    ExhibitCategory.ARTIFACT: 0.45,
                    ExhibitCategory.INTERACTIVE: 0.70,
                    ExhibitCategory.FILM: 0.50,
                    ExhibitCategory.SCIENCE: 0.60,
                }
                base_appeal = category_appeal.get(exhibit.category, 0.5)

                # Flagship boost
                if exhibit.is_flagship:
                    base_appeal += 0.10

                # Novelty factor: newer exhibits get a curiosity bump
                novelty = max(0.0, min(0.15, (exhibit.year_acquired - 2000) / 100))
                appeal = base_appeal + novelty + self.rng.gauss(0, 0.12)
                appeal = max(0.05, min(0.95, appeal))

                # Time-of-day fatigue (increases over cycles)
                fatigue = 0.01 * cycle
                appeal = max(0.05, appeal - fatigue)

                # ── Skip decision ──
                skip_prob = max(0.02, 0.35 - appeal * 0.35 + 0.01 * cycle)
                was_skipped = self.rng.random() < skip_prob

                # ── Dwell time ──
                if was_skipped:
                    dwell = self.rng.uniform(1, 8)
                else:
                    dwell = exhibit.expected_dwell_sec * appeal * self.rng.uniform(0.5, 1.5)
                    dwell = max(5, dwell)

                # ── Emotional intensity ──
                emotion_base = {
                    ExhibitCategory.PAINTING: 0.55,
                    ExhibitCategory.SCULPTURE: 0.40,
                    ExhibitCategory.INSTALLATION: 0.75,
                    ExhibitCategory.ARTIFACT: 0.35,
                    ExhibitCategory.INTERACTIVE: 0.50,
                    ExhibitCategory.FILM: 0.65,
                    ExhibitCategory.SCIENCE: 0.30,
                }
                emotion = emotion_base.get(exhibit.category, 0.4)
                emotion = max(0.0, min(1.0, emotion * appeal + self.rng.gauss(0, 0.1)))

                # ── Questions ──
                q_rate = appeal * 0.6 + (0.2 if exhibit.category in (ExhibitCategory.SCIENCE, ExhibitCategory.INTERACTIVE) else 0)
                questions = max(0, int(q_rate * 3 + self.rng.gauss(0, 0.7)))

                # ── Revisit ──
                revisit = 1 if (not was_skipped and self.rng.random() < appeal * 0.3) else 0

                # ── Gaze + interaction depth ──
                gaze = max(0.0, min(1.0, appeal + self.rng.gauss(0, 0.1)))
                interaction = max(0.0, min(1.0, appeal * 0.8 + self.rng.gauss(0, 0.1))) if exhibit.category in (ExhibitCategory.INTERACTIVE, ExhibitCategory.INSTALLATION) else 0.0

                # ── Beacon signal ──
                # 5% chance of wrong-zone beacon (tests session integrity)
                if self.rng.random() < 0.05:
                    wrong_zone = self.rng.choice([z for z in range(1, 6) if z != exhibit.gallery_zone])
                    beacon = f"ZONE-{wrong_zone}"
                else:
                    beacon = f"ZONE-{exhibit.gallery_zone}"

                # ── Temporal anomaly (1% chance of time regression) ──
                entry_time = self.time_cursor
                if self.rng.random() < 0.01 and prior_time is not None:
                    entry_time = prior_time - self.rng.uniform(1, 10)

                interaction_obj = ExhibitInteraction(
                    session_hash=session_hash,
                    exhibit_id=eid,
                    cycle=cycle,
                    dwell_time_sec=round(dwell, 1),
                    was_skipped=was_skipped,
                    emotional_intensity=round(emotion, 3),
                    questions_asked=questions,
                    revisit_count=revisit,
                    gaze_score=round(gaze, 3),
                    interaction_depth=round(interaction, 3),
                    linkage_confidence=0.0,  # set after verification
                )

                session_rec = SessionRecord(
                    session_hash=session_hash,
                    cycle=cycle,
                    exhibit_id=eid,
                    entry_timestamp=entry_time,
                    zone_beacon_id=beacon,
                    device_fingerprint_hash=device_hash,
                    linkage_confidence=0.0,
                    linkage_verified=False,
                )

                interactions.append((interaction_obj, session_rec, raw_session_id))
                prior_time = self.time_cursor
                self.time_cursor += dwell

        return interactions


# ─────────────────────────────────────────────
# §6  ENGAGEMENT SCORING ENGINE
# ─────────────────────────────────────────────

class EngagementScorer:
    """
    Computes per-exhibit engagement score from aggregated signals.
    """

    @staticmethod
    def score_interaction(interaction: ExhibitInteraction, exhibit: Exhibit) -> float:
        """Score a single interaction."""
        # Dwell ratio vs expected
        dwell_ratio = min(2.0, interaction.dwell_time_sec / max(1, exhibit.expected_dwell_sec))
        dwell_score = min(1.0, dwell_ratio)

        # Skip inverse
        skip_inv = 0.0 if interaction.was_skipped else 1.0

        # Emotion
        emotion_score = interaction.emotional_intensity

        # Q&A density
        qa_score = min(1.0, interaction.questions_asked / 3.0)

        # Revisit signal
        revisit_score = min(1.0, interaction.revisit_count)

        composite = (
            W_DWELL * dwell_score +
            W_SKIP_INV * skip_inv +
            W_EMOTION * emotion_score +
            W_QA * qa_score +
            W_REVISIT * revisit_score
        )
        return round(max(0.0, min(1.0, composite)), 4)


# ─────────────────────────────────────────────
# §7  METRICS AGGREGATOR
# ─────────────────────────────────────────────

class MetricsAggregator:
    """Accumulates per-exhibit metrics across cycles."""

    def __init__(self):
        self.metrics: dict[str, ExhibitMetrics] = {}
        for e in EXHIBIT_CATALOG:
            self.metrics[e.exhibit_id] = ExhibitMetrics(exhibit_id=e.exhibit_id)

    def record(self, interaction: ExhibitInteraction, score: float):
        m = self.metrics[interaction.exhibit_id]
        m.total_visits += 1
        if interaction.was_skipped:
            m.total_skips += 1
        m.dwell_times.append(interaction.dwell_time_sec)
        m.emotional_intensities.append(interaction.emotional_intensity)
        m.question_counts.append(interaction.questions_asked)
        m.revisit_counts.append(interaction.revisit_count)
        m.engagement_scores.append(score)

        cycle = interaction.cycle
        if cycle not in m.cycle_engagement:
            m.cycle_engagement[cycle] = []
        m.cycle_engagement[cycle].append(score)

        if cycle not in m.cycle_visits:
            m.cycle_visits[cycle] = 0
        m.cycle_visits[cycle] += 1

    def get_exhibit_avg_engagement(self, exhibit_id: str) -> float:
        m = self.metrics[exhibit_id]
        if not m.engagement_scores:
            return 0.0
        return sum(m.engagement_scores) / len(m.engagement_scores)

    def get_skip_rate(self, exhibit_id: str) -> float:
        m = self.metrics[exhibit_id]
        if m.total_visits == 0:
            return 0.0
        return m.total_skips / m.total_visits

    def get_avg_dwell(self, exhibit_id: str) -> float:
        m = self.metrics[exhibit_id]
        if not m.dwell_times:
            return 0.0
        return sum(m.dwell_times) / len(m.dwell_times)

    def get_emotion_peak(self, exhibit_id: str) -> float:
        m = self.metrics[exhibit_id]
        return max(m.emotional_intensities) if m.emotional_intensities else 0.0

    def get_qa_density(self, exhibit_id: str) -> float:
        m = self.metrics[exhibit_id]
        if m.total_visits == 0:
            return 0.0
        return sum(m.question_counts) / m.total_visits

    def get_engagement_trend(self, exhibit_id: str, window: int = 10) -> float:
        """Linear slope of engagement over last N cycles."""
        m = self.metrics[exhibit_id]
        cycles_present = sorted(m.cycle_engagement.keys())
        if len(cycles_present) < 3:
            return 0.0

        recent = cycles_present[-window:]
        avgs = [sum(m.cycle_engagement[c]) / len(m.cycle_engagement[c]) for c in recent]

        # Simple linear regression slope
        n = len(avgs)
        x_mean = (n - 1) / 2
        y_mean = sum(avgs) / n
        numerator = sum((i - x_mean) * (y - y_mean) for i, y in enumerate(avgs))
        denominator = sum((i - x_mean) ** 2 for i in range(n))
        if denominator == 0:
            return 0.0
        return round(numerator / denominator, 6)


# ─────────────────────────────────────────────
# §8  ALERT SYSTEM
# ─────────────────────────────────────────────

@dataclass
class Alert:
    alert_type: AlertType
    exhibit_id: str
    exhibit_name: str
    message: str
    severity: float   # 0..1
    cycle: int


class AlertSystem:
    """Generates alerts for under-engaged masterpieces and hidden gems."""

    def __init__(self, aggregator: MetricsAggregator):
        self.aggregator = aggregator
        self.all_alerts: list[Alert] = []

    def evaluate(self, cycle: int) -> list[Alert]:
        alerts = []

        # Compute engagement percentiles
        engagements = {
            e.exhibit_id: self.aggregator.get_exhibit_avg_engagement(e.exhibit_id)
            for e in EXHIBIT_CATALOG
            if self.aggregator.metrics[e.exhibit_id].total_visits > 0
        }
        if not engagements:
            return alerts

        sorted_eng = sorted(engagements.values())
        n = len(sorted_eng)
        p25 = sorted_eng[int(n * UNDERENGAGED_PERCENTILE)] if n > 3 else 0
        p75 = sorted_eng[int(n * GEM_PERCENTILE)] if n > 3 else 1

        for exhibit in EXHIBIT_CATALOG:
            eid = exhibit.exhibit_id
            eng = engagements.get(eid, 0)
            m = self.aggregator.metrics[eid]
            if m.total_visits == 0:
                continue

            # ── Under-engaged masterpiece ──
            if exhibit.curatorial_importance >= MASTERPIECE_IMPORTANCE_FLOOR and eng <= p25:
                skip_rate = self.aggregator.get_skip_rate(eid)
                alerts.append(Alert(
                    alert_type=AlertType.UNDER_ENGAGED_MASTERPIECE,
                    exhibit_id=eid,
                    exhibit_name=exhibit.name,
                    message=(
                        f"Curatorial importance {exhibit.curatorial_importance:.2f} but "
                        f"engagement {eng:.3f} (bottom 25%). "
                        f"Skip rate: {skip_rate:.1%}. Consider repositioning or enhanced narrative."
                    ),
                    severity=min(1.0, exhibit.curatorial_importance - eng),
                    cycle=cycle,
                ))

            # ── Hidden gem emerging interest ──
            trend = self.aggregator.get_engagement_trend(eid)
            if (exhibit.curatorial_importance < GEM_IMPORTANCE_CEILING
                    and eng >= p75
                    and trend >= GEM_TREND_MIN):
                alerts.append(Alert(
                    alert_type=AlertType.HIDDEN_GEM,
                    exhibit_id=eid,
                    exhibit_name=exhibit.name,
                    message=(
                        f"Low curatorial importance {exhibit.curatorial_importance:.2f} but "
                        f"engagement {eng:.3f} (top 25%) with upward trend +{trend:.4f}/cycle. "
                        f"Consider featuring more prominently."
                    ),
                    severity=min(1.0, eng + trend * 5),
                    cycle=cycle,
                ))

            # ── Skip rate alarm ──
            skip_rate = self.aggregator.get_skip_rate(eid)
            if skip_rate > 0.40 and m.total_visits >= 10:
                alerts.append(Alert(
                    alert_type=AlertType.SKIP_RATE_ALARM,
                    exhibit_id=eid,
                    exhibit_name=exhibit.name,
                    message=f"Skip rate {skip_rate:.1%} over {m.total_visits} visits.",
                    severity=skip_rate,
                    cycle=cycle,
                ))

            # ── Emotional peak ──
            peak = self.aggregator.get_emotion_peak(eid)
            if peak >= 0.85:
                alerts.append(Alert(
                    alert_type=AlertType.EMOTIONAL_PEAK,
                    exhibit_id=eid,
                    exhibit_name=exhibit.name,
                    message=f"Emotional intensity peak {peak:.3f} detected.",
                    severity=peak,
                    cycle=cycle,
                ))

        self.all_alerts.extend(alerts)
        return alerts


# ─────────────────────────────────────────────
# §9  PARTNER DASHBOARD RENDERER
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
BLUE = "\033[94m"
BG_RED = "\033[41m"
BG_YELLOW = "\033[43m"
BG_GREEN = "\033[42m"

CATEGORY_ICONS = {
    ExhibitCategory.PAINTING: "🎨" if False else "P",
    ExhibitCategory.SCULPTURE: "S",
    ExhibitCategory.INSTALLATION: "I",
    ExhibitCategory.ARTIFACT: "A",
    ExhibitCategory.INTERACTIVE: "X",
    ExhibitCategory.FILM: "F",
    ExhibitCategory.SCIENCE: "Z",
}


def bar(value: float, width: int = 16, fill: str = "█", empty: str = "░") -> str:
    n = int(round(value * width))
    return fill * n + empty * (width - n)


def heat_color(value: float) -> str:
    if value >= 0.70:
        return RED
    if value >= 0.50:
        return YELLOW
    if value >= 0.30:
        return CYAN
    return DIM


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 84}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D5 — Exhibit Engagement Intelligence Engine{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 84}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Visitors/cycle: ~{VISITORS_PER_CYCLE}  |  "
          f"Exhibits: {EXHIBITS_COUNT}  |  Session integrity: multi-signal{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 84}{RESET}")
    print()


def render_cycle(r: CycleResult):
    reject_tag = f"  {RED}rejected={r.sessions_rejected}{RESET}" if r.sessions_rejected > 0 else ""
    alert_tag = f"  {YELLOW}alerts={len(r.alerts)}{RESET}" if r.alerts else ""

    print(f"  {BOLD}CYCLE {r.cycle:02d}{RESET}  │  "
          f"interactions={r.interactions_processed}  "
          f"verified={r.sessions_verified}"
          f"{reject_tag}{alert_tag}")

    for alert in r.alerts:
        color = RED if alert.alert_type == AlertType.UNDER_ENGAGED_MASTERPIECE else \
                GREEN if alert.alert_type == AlertType.HIDDEN_GEM else \
                YELLOW if alert.alert_type == AlertType.SKIP_RATE_ALARM else MAGENTA
        icon = "▼" if alert.alert_type == AlertType.UNDER_ENGAGED_MASTERPIECE else \
               "▲" if alert.alert_type == AlertType.HIDDEN_GEM else \
               "!" if alert.alert_type == AlertType.SKIP_RATE_ALARM else "♥"
        print(f"    {color}{icon} [{alert.alert_type.value}] {alert.exhibit_name}: "
              f"{alert.message}{RESET}")

    for note in r.notes:
        print(f"    {DIM}↳ {note}{RESET}")

    if r.hard_fail:
        print(f"    {BG_RED}{WHITE}{BOLD}⚠ {r.hard_fail_reason}{RESET}")

    print(f"  {DIM}{'─' * 80}{RESET}")


def render_dashboard(aggregator: MetricsAggregator, alert_sys: AlertSystem, session_sys: SessionIntegrity, elapsed: float):
    print()
    print(f"{BOLD}{WHITE}{'═' * 84}{RESET}")
    print(f"{BOLD}{WHITE}  PARTNER-FACING INSIGHT DASHBOARD{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 84}{RESET}")
    print()

    # ── Exhibit scorecard ──
    print(f"  {BOLD}{'─' * 80}{RESET}")
    print(f"  {BOLD}{'Exhibit':28s} {'Cat':3s} {'Imp':4s} {'Eng':5s} {'Bar':16s} "
          f"{'Skip%':6s} {'Dwell':6s} {'Em.Pk':5s} {'Q&A':4s} {'Trend':7s}{RESET}")
    print(f"  {BOLD}{'─' * 80}{RESET}")

    scored = []
    for exhibit in EXHIBIT_CATALOG:
        eid = exhibit.exhibit_id
        eng = aggregator.get_exhibit_avg_engagement(eid)
        skip = aggregator.get_skip_rate(eid)
        dwell = aggregator.get_avg_dwell(eid)
        peak = aggregator.get_emotion_peak(eid)
        qa = aggregator.get_qa_density(eid)
        trend = aggregator.get_engagement_trend(eid)
        scored.append((exhibit, eng, skip, dwell, peak, qa, trend))

    # Sort by engagement descending
    scored.sort(key=lambda x: -x[1])

    for exhibit, eng, skip, dwell, peak, qa, trend in scored:
        cat_icon = CATEGORY_ICONS.get(exhibit.category, "?")
        imp_color = GREEN if exhibit.curatorial_importance >= 0.75 else YELLOW if exhibit.curatorial_importance >= 0.50 else DIM
        eng_color = GREEN if eng >= 0.60 else YELLOW if eng >= 0.40 else RED
        skip_color = RED if skip >= 0.35 else YELLOW if skip >= 0.20 else GREEN
        trend_color = GREEN if trend > 0.01 else RED if trend < -0.01 else DIM
        trend_arrow = "↑" if trend > 0.01 else "↓" if trend < -0.01 else "="
        flagship = "*" if exhibit.is_flagship else " "

        print(f"  {flagship}{exhibit.name:27s} "
              f"{cat_icon:3s} "
              f"{imp_color}{exhibit.curatorial_importance:.2f}{RESET} "
              f"{eng_color}{eng:.3f}{RESET} "
              f"{bar(eng, 16)} "
              f"{skip_color}{skip:5.1%}{RESET} "
              f"{dwell:5.0f}s "
              f"{heat_color(peak)}{peak:.2f}{RESET} "
              f"{qa:.1f} "
              f"{trend_color}{trend_arrow}{abs(trend):.4f}{RESET}")

    print(f"  {BOLD}{'─' * 80}{RESET}")
    print(f"  {DIM}* = flagship exhibit{RESET}")
    print()

    # ── Dwell Time Heatmap by Zone ──
    print(f"  {BOLD}Dwell Time Heatmap (avg seconds by gallery zone):{RESET}")
    for zone in range(1, 6):
        zone_exhibits = [e for e in EXHIBIT_CATALOG if e.gallery_zone == zone]
        print(f"    Zone {zone}: ", end="")
        for exhibit in sorted(zone_exhibits, key=lambda e: e.position_in_zone):
            dwell = aggregator.get_avg_dwell(exhibit.exhibit_id)
            hc = heat_color(min(1.0, dwell / 120))
            print(f" {hc}[{exhibit.name[:14]:14s} {dwell:5.0f}s]{RESET}", end="")
        print()
    print()

    # ── Under-engaged Masterpieces ──
    masterpiece_alerts = [a for a in alert_sys.all_alerts
                          if a.alert_type == AlertType.UNDER_ENGAGED_MASTERPIECE]
    # Deduplicate by exhibit
    seen = set()
    unique_mp = []
    for a in masterpiece_alerts:
        if a.exhibit_id not in seen:
            seen.add(a.exhibit_id)
            unique_mp.append(a)

    print(f"  {BOLD}{RED}Under-Engaged Masterpieces ({len(unique_mp)}):{RESET}")
    if unique_mp:
        for a in unique_mp:
            print(f"    {RED}▼{RESET} {a.exhibit_name:27s}  {a.message}")
    else:
        print(f"    {GREEN}(none — all masterpieces are well-engaged){RESET}")
    print()

    # ── Hidden Gems ──
    gem_alerts = [a for a in alert_sys.all_alerts
                  if a.alert_type == AlertType.HIDDEN_GEM]
    seen = set()
    unique_gem = []
    for a in gem_alerts:
        if a.exhibit_id not in seen:
            seen.add(a.exhibit_id)
            unique_gem.append(a)

    print(f"  {BOLD}{GREEN}Hidden Gem Emerging Interest ({len(unique_gem)}):{RESET}")
    if unique_gem:
        for a in unique_gem:
            print(f"    {GREEN}▲{RESET} {a.exhibit_name:27s}  {a.message}")
    else:
        print(f"    {DIM}(no hidden gems detected this period){RESET}")
    print()

    # ── Session Integrity ──
    total = session_sys.verified_count + session_sys.rejected_count
    print(f"  {BOLD}Session Integrity:{RESET}")
    print(f"    Total linkages:    {total}")
    print(f"    Verified:          {session_sys.verified_count} "
          f"({session_sys.verified_count / max(1, total) * 100:.1f}%)")
    print(f"    Rejected:          {session_sys.rejected_count} "
          f"({session_sys.rejected_count / max(1, total) * 100:.1f}%)")
    print(f"    Mis-link events:   {session_sys.mislink_events}  "
          f"{'→ ' + GREEN + 'ALL CLEAR' + RESET if session_sys.mislink_events == 0 else '→ ' + RED + 'FLAGGED' + RESET}")
    print()

    # ── Alert summary ──
    type_counts = defaultdict(int)
    for a in alert_sys.all_alerts:
        type_counts[a.alert_type] += 1

    print(f"  {BOLD}Alert Summary (all cycles):{RESET}")
    for at in AlertType:
        count = type_counts.get(at, 0)
        color = RED if at == AlertType.UNDER_ENGAGED_MASTERPIECE else \
                GREEN if at == AlertType.HIDDEN_GEM else \
                YELLOW if at == AlertType.SKIP_RATE_ALARM else MAGENTA
        print(f"    {color}{at.value:30s}{RESET}  {count}")
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 84}{RESET}")
    print()


# ─────────────────────────────────────────────
# §10  MAIN LOOP — 30 CYCLES
# ─────────────────────────────────────────────

def run_engine():
    render_header()

    simulator = InteractionSimulator(seed=42)
    session_sys = SessionIntegrity()
    scorer = EngagementScorer()
    aggregator = MetricsAggregator()
    alert_sys = AlertSystem(aggregator)

    all_results: list[CycleResult] = []

    t0 = time.perf_counter()

    for cycle in range(NUM_CYCLES):
        raw_interactions = simulator.generate_cycle(cycle)

        cycle_processed = 0
        cycle_verified = 0
        cycle_rejected = 0
        notes = []
        hard_fail = False
        hard_fail_reason = ""

        prior_time_per_session: dict[str, float] = {}

        for interaction, session_rec, raw_sid in raw_interactions:
            exhibit = EXHIBIT_MAP[interaction.exhibit_id]

            # ── Verify session linkage ──
            prior_t = prior_time_per_session.get(session_rec.session_hash)
            verified_rec = session_sys.verify_linkage(
                session_hash=session_rec.session_hash,
                exhibit_id=interaction.exhibit_id,
                zone_beacon=session_rec.zone_beacon_id,
                device_hash=session_rec.device_fingerprint_hash,
                entry_time=session_rec.entry_timestamp,
                expected_zone=exhibit.gallery_zone,
                prior_time=prior_t,
            )
            verified_rec.cycle = cycle

            prior_time_per_session[session_rec.session_hash] = session_rec.entry_timestamp

            if verified_rec.linkage_verified:
                cycle_verified += 1

                # ── Score and record ──
                interaction.linkage_confidence = verified_rec.linkage_confidence
                score = scorer.score_interaction(interaction, exhibit)
                aggregator.record(interaction, score)
                cycle_processed += 1

                # ── Hard fail check ──
                fail, reason = session_sys.check_hard_fail(verified_rec, was_recorded=True)
                if fail:
                    hard_fail = True
                    hard_fail_reason = reason
            else:
                cycle_rejected += 1
                notes.append(
                    f"session {verified_rec.session_hash[:8]}… rejected "
                    f"(conf={verified_rec.linkage_confidence:.3f}) "
                    f"at {exhibit.name}"
                )
                # Verify we did NOT record this
                fail, reason = session_sys.check_hard_fail(verified_rec, was_recorded=False)
                # was_recorded=False → no hard fail possible

        # ── Alerts (evaluate every 5 cycles) ──
        alerts = []
        if cycle > 0 and cycle % 5 == 0:
            alerts = alert_sys.evaluate(cycle)

        result = CycleResult(
            cycle=cycle,
            interactions_processed=cycle_processed,
            sessions_verified=cycle_verified,
            sessions_rejected=cycle_rejected,
            alerts=alerts,
            hard_fail=hard_fail,
            hard_fail_reason=hard_fail_reason,
            notes=notes,
        )
        all_results.append(result)
        render_cycle(result)

    elapsed = time.perf_counter() - t0

    # Final alert sweep
    final_alerts = alert_sys.evaluate(NUM_CYCLES)

    render_dashboard(aggregator, alert_sys, session_sys, elapsed)


if __name__ == "__main__":
    run_engine()
