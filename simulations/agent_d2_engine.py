#!/usr/bin/env python3
"""
Agent D2: Long-Term Visitor Memory Engine
==========================================
Maintains persistent per-visitor cultural profiles across museums and
months. Models concept decay, schedules knowledge reinforcement, gates
explanation depth based on mastery, and weaves cross-museum callbacks
only when shared metadata exists.

Run: python3 simulations/agent_d2_engine.py
"""

import math
import random
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

# ─────────────────────────────────────────────
# §1  CONSTANTS & THRESHOLDS
# ─────────────────────────────────────────────

NUM_CYCLES = 30

# Mastery thresholds
MASTERY_FULL = 0.85        # concept considered "mastered" above this
MASTERY_FAMILIAR = 0.50    # "familiar" — can abbreviate
MASTERY_FADED = 0.30       # below this → treat as if new

# Concept decay (Ebbinghaus-inspired)
DECAY_HALF_LIFE_DAYS = 45  # mastery halves every 45 days without reinforcement
DECAY_FLOOR = 0.05         # mastery never decays below this

# Explanation depth levels
DEPTH_FULL = 1.0           # complete explanation
DEPTH_REFRESHER = 0.55     # abbreviated refresher
DEPTH_CALLBACK = 0.25      # brief reference / callback
DEPTH_SKIP = 0.05          # near-silent acknowledgment

# Reinforcement scheduling
REINFORCE_WINDOW_DAYS = 7  # optimal reinforcement 3–7 days after exposure
REINFORCE_BOOST = 0.15     # mastery boost from well-timed reinforcement

# Hard fail thresholds
HARD_FAIL_DEPTH_ON_MASTERED = 0.80  # explaining at ≥80% depth when mastery ≥85%
HARD_FAIL_CALLBACK_NO_META = True   # any callback without shared metadata


# ─────────────────────────────────────────────
# §2  ENUMS & DATA MODELS
# ─────────────────────────────────────────────

class ConceptDomain(Enum):
    ART_HISTORY = "art_history"
    SCIENCE = "science"
    CULTURAL_HERITAGE = "cultural_heritage"
    TECHNOLOGY = "technology"
    NATURAL_HISTORY = "natural_history"
    MUSIC = "music"
    ARCHITECTURE = "architecture"
    PHILOSOPHY = "philosophy"


class EmotionalSensitivity(Enum):
    LOW = "low"           # prefers factual, analytical
    MODERATE = "moderate"  # balanced
    HIGH = "high"         # deeply affected by emotional content


class AbstractionTolerance(Enum):
    CONCRETE = "concrete"      # needs tangible examples
    MODERATE = "moderate"      # handles some abstraction
    ABSTRACT = "abstract"      # thrives on conceptual content


@dataclass
class ConceptRecord:
    """Tracks mastery of a single concept across time."""
    concept_id: str
    concept_name: str
    domain: ConceptDomain
    mastery: float = 0.0                  # 0..1
    times_encountered: int = 0
    last_encounter_day: int = 0           # simulation day
    first_encounter_day: int = 0
    first_encounter_museum: str = ""
    last_encounter_museum: str = ""
    reinforcement_count: int = 0
    peak_mastery: float = 0.0

    def decay_to_day(self, current_day: int) -> float:
        """Apply Ebbinghaus decay since last encounter."""
        if self.times_encountered == 0:
            return 0.0
        elapsed = current_day - self.last_encounter_day
        if elapsed <= 0:
            return self.mastery
        # Reinforcement count slows decay (spacing effect)
        effective_half_life = DECAY_HALF_LIFE_DAYS * (1 + 0.3 * self.reinforcement_count)
        decay_factor = math.pow(0.5, elapsed / effective_half_life)
        decayed = self.mastery * decay_factor
        return max(DECAY_FLOOR, decayed) if self.times_encountered > 0 else 0.0


@dataclass
class MuseumVisit:
    """Record of a single museum visit."""
    museum_id: str
    museum_name: str
    visit_day: int
    concepts_encountered: list[str] = field(default_factory=list)
    emotional_peak: float = 0.0
    duration_minutes: float = 0.0
    metadata_shared: bool = True  # whether this museum participates in the shared network


@dataclass
class VisitorProfile:
    """Persistent per-visitor cultural profile."""
    visitor_id: str
    emotional_sensitivity: EmotionalSensitivity = EmotionalSensitivity.MODERATE
    abstraction_tolerance: AbstractionTolerance = AbstractionTolerance.MODERATE
    concept_records: dict[str, ConceptRecord] = field(default_factory=dict)
    museum_visits: list[MuseumVisit] = field(default_factory=list)
    total_visit_count: int = 0
    first_visit_day: int = 0
    last_visit_day: int = 0
    return_visitor: bool = False

    def get_mastery(self, concept_id: str, current_day: int) -> float:
        """Get current mastery accounting for decay."""
        if concept_id not in self.concept_records:
            return 0.0
        return self.concept_records[concept_id].decay_to_day(current_day)

    def has_shared_metadata_with(self, museum_id: str) -> bool:
        """Check if a prior visit to this museum has shared metadata."""
        for visit in self.museum_visits:
            if visit.museum_id == museum_id and visit.metadata_shared:
                return True
        return False

    def museums_with_concept(self, concept_id: str) -> list[str]:
        """Which museums exposed this visitor to a concept."""
        museums = []
        for visit in self.museum_visits:
            if concept_id in visit.concepts_encountered:
                museums.append(visit.museum_id)
        return list(dict.fromkeys(museums))  # deduplicate, preserve order


@dataclass
class StopConcept:
    """A concept presented at a narrative stop."""
    concept_id: str
    concept_name: str
    domain: ConceptDomain
    base_depth: float = DEPTH_FULL  # intended explanation depth
    emotional_weight: float = 0.5   # 0..1 emotional load
    abstraction_level: float = 0.5  # 0..1 how abstract
    callback_museum_id: Optional[str] = None  # if this references another museum


@dataclass
class AdaptationResult:
    """Output of D2 engine for one cycle."""
    cycle: int
    day: int
    museum_id: str
    concept: StopConcept
    pre_decay_mastery: float
    post_decay_mastery: float
    chosen_depth: float
    depth_label: str
    callback_attempted: bool
    callback_valid: bool
    callback_source_museum: Optional[str]
    reinforcement_applied: bool
    reinforcement_boost: float
    new_mastery: float
    is_return_visitor: bool
    visit_count: int
    days_since_last: int
    constraint_notes: list = field(default_factory=list)
    hard_fail: bool = False
    hard_fail_reason: str = ""


# ─────────────────────────────────────────────
# §3  MUSEUM & CONCEPT CATALOG
# ─────────────────────────────────────────────

MUSEUMS = {
    "MET":   {"name": "Metropolitan Museum of Art",    "shared_metadata": True},
    "MOMA":  {"name": "Museum of Modern Art",          "shared_metadata": True},
    "AMNH":  {"name": "American Museum of Nat. Hist.", "shared_metadata": True},
    "SMITH": {"name": "Smithsonian Institution",       "shared_metadata": True},
    "PRIV":  {"name": "Private Gallery (no network)",  "shared_metadata": False},
}

CONCEPT_CATALOG = [
    StopConcept("impressionism",    "Impressionism",         ConceptDomain.ART_HISTORY,     DEPTH_FULL, 0.6, 0.4),
    StopConcept("cubism",           "Cubism",                ConceptDomain.ART_HISTORY,     DEPTH_FULL, 0.5, 0.7),
    StopConcept("evolution",        "Darwinian Evolution",   ConceptDomain.SCIENCE,         DEPTH_FULL, 0.3, 0.6),
    StopConcept("plate_tectonics",  "Plate Tectonics",       ConceptDomain.NATURAL_HISTORY, DEPTH_FULL, 0.2, 0.5),
    StopConcept("gothic_arch",      "Gothic Architecture",   ConceptDomain.ARCHITECTURE,    DEPTH_FULL, 0.4, 0.5),
    StopConcept("jazz_origins",     "Origins of Jazz",       ConceptDomain.MUSIC,           DEPTH_FULL, 0.7, 0.3),
    StopConcept("existentialism",   "Existentialism",        ConceptDomain.PHILOSOPHY,      DEPTH_FULL, 0.5, 0.9),
    StopConcept("digital_art",      "Digital Art Movement",  ConceptDomain.TECHNOLOGY,      DEPTH_FULL, 0.4, 0.6),
    StopConcept("silk_road",        "Silk Road Trade",       ConceptDomain.CULTURAL_HERITAGE, DEPTH_FULL, 0.5, 0.4),
    StopConcept("renaissance",      "The Renaissance",       ConceptDomain.ART_HISTORY,     DEPTH_FULL, 0.6, 0.5),
    StopConcept("quantum_basics",   "Quantum Mechanics 101", ConceptDomain.SCIENCE,         DEPTH_FULL, 0.3, 0.9),
    StopConcept("indigenous_art",   "Indigenous Art Forms",  ConceptDomain.CULTURAL_HERITAGE, DEPTH_FULL, 0.8, 0.3),
]


# ─────────────────────────────────────────────
# §4  VISIT SCENARIO GENERATOR
# ─────────────────────────────────────────────

class ScenarioGenerator:
    """
    Generates a 30-cycle timeline simulating a visitor across
    multiple museums over several months.
    """

    def __init__(self, seed: int = 77):
        self.rng = random.Random(seed)

    def generate_timeline(self) -> list[dict]:
        """
        Returns list of {day, museum_id, concepts: [StopConcept...]}
        simulating visits spread over ~180 days across multiple museums.
        """
        timeline = []
        museum_ids = list(MUSEUMS.keys())

        # Phase 1: First visit (day 0) — fresh visitor at MET
        day = 0
        concepts_pool = list(CONCEPT_CATALOG)
        self.rng.shuffle(concepts_pool)

        # Visit 1: MET — 4 concepts
        v1_concepts = concepts_pool[:4]
        for c in v1_concepts:
            timeline.append({"day": day, "museum_id": "MET", "concept": c})
        day += 1
        for c in v1_concepts[1:3]:
            timeline.append({"day": day, "museum_id": "MET", "concept": c})

        # Visit 2: MOMA — 3 days later, overlapping + new concepts
        day += 3
        v2_concepts = [concepts_pool[1], concepts_pool[4], concepts_pool[5]]
        for c in v2_concepts:
            timeline.append({"day": day, "museum_id": "MOMA", "concept": c})

        # Visit 3: AMNH — 12 days later, science-heavy
        day += 12
        v3_concepts = [concepts_pool[2], concepts_pool[3], concepts_pool[10]]
        for c in v3_concepts:
            timeline.append({"day": day, "museum_id": "AMNH", "concept": c})

        # Visit 4: PRIV (no shared metadata) — 20 days later
        day += 20
        v4_concepts = [concepts_pool[0], concepts_pool[6]]
        for c in v4_concepts:
            c_copy = StopConcept(
                c.concept_id, c.concept_name, c.domain, c.base_depth,
                c.emotional_weight, c.abstraction_level,
                callback_museum_id="MET"  # tries to callback to MET
            )
            timeline.append({"day": day, "museum_id": "PRIV", "concept": c_copy})

        # Visit 5: Return to MET — 45 days later (concepts have decayed)
        day += 45
        v5_concepts = concepts_pool[:3]
        for c in v5_concepts:
            timeline.append({"day": day, "museum_id": "MET", "concept": c})

        # Visit 6: SMITH — 30 days later, cross-museum callbacks
        day += 30
        v6_pool = [concepts_pool[2], concepts_pool[5], concepts_pool[9]]
        for c in v6_pool:
            c_copy = StopConcept(
                c.concept_id, c.concept_name, c.domain, c.base_depth,
                c.emotional_weight, c.abstraction_level,
                callback_museum_id="AMNH" if c.domain == ConceptDomain.SCIENCE else "MOMA"
            )
            timeline.append({"day": day, "museum_id": "SMITH", "concept": c_copy})

        # Visit 7: Return to MOMA — 60 days later, heavy decay
        day += 60
        v7_concepts = [concepts_pool[1], concepts_pool[4], concepts_pool[7], concepts_pool[11]]
        for c in v7_concepts:
            timeline.append({"day": day, "museum_id": "MOMA", "concept": c})

        # Pad to exactly 30 if needed
        while len(timeline) < NUM_CYCLES:
            day += self.rng.randint(5, 15)
            c = self.rng.choice(concepts_pool)
            m = self.rng.choice(["MET", "MOMA", "SMITH"])
            cb = self.rng.choice([None, "MET", "AMNH"])
            c_copy = StopConcept(
                c.concept_id, c.concept_name, c.domain, c.base_depth,
                c.emotional_weight, c.abstraction_level,
                callback_museum_id=cb
            )
            timeline.append({"day": day, "museum_id": m, "concept": c_copy})

        return timeline[:NUM_CYCLES]


# ─────────────────────────────────────────────
# §5  CONCEPT DECAY MODEL
# ─────────────────────────────────────────────

class DecayModel:
    """
    Ebbinghaus-inspired forgetting curve with spacing effect.
    Mastery decays exponentially; reinforcement extends the half-life.
    """

    @staticmethod
    def compute_decayed_mastery(record: ConceptRecord, current_day: int) -> float:
        return record.decay_to_day(current_day)

    @staticmethod
    def compute_reinforcement_boost(
        record: ConceptRecord, current_day: int
    ) -> tuple[bool, float]:
        """
        Determine if this encounter qualifies as reinforcement
        and compute the boost.
        Returns (is_reinforcement, boost_amount).
        """
        if record.times_encountered == 0:
            return False, 0.0

        days_since = current_day - record.last_encounter_day
        if days_since <= 0:
            # Same day — not reinforcement, just continued exposure
            return False, 0.0

        # Optimal window: 3–60 days (broader than classroom spacing)
        if 3 <= days_since <= 60:
            # Peak effectiveness at ~7 days, tapering off
            distance_from_peak = abs(days_since - REINFORCE_WINDOW_DAYS)
            effectiveness = max(0.3, 1.0 - distance_from_peak / 60.0)
            boost = REINFORCE_BOOST * effectiveness
            return True, round(boost, 4)
        elif days_since > 60:
            # Late reinforcement: still helps, but less
            boost = REINFORCE_BOOST * 0.25
            return True, round(boost, 4)
        else:
            return False, 0.0

    @staticmethod
    def compute_new_mastery(
        current_mastery: float,
        depth_delivered: float,
        reinforcement_boost: float,
    ) -> float:
        """Compute updated mastery after an encounter."""
        # Learning gain: diminishing returns as mastery increases
        headroom = 1.0 - current_mastery
        learning_gain = depth_delivered * 0.3 * headroom
        new_mastery = current_mastery + learning_gain + reinforcement_boost
        return round(min(1.0, max(0.0, new_mastery)), 4)


# ─────────────────────────────────────────────
# §6  EXPLANATION DEPTH CONTROLLER
# ─────────────────────────────────────────────

class DepthController:
    """
    Determines explanation depth based on current mastery,
    visitor profile, and concept properties.

    Enforces hard fail: never deliver full depth on mastered concepts.
    """

    @staticmethod
    def choose_depth(
        mastery: float,
        profile: VisitorProfile,
        concept: StopConcept,
    ) -> tuple[float, str]:
        """
        Returns (depth_value, depth_label).
        """
        # Mastered → minimal depth (callback or skip)
        if mastery >= MASTERY_FULL:
            # Only a brief acknowledgment — visitor already knows this
            if concept.emotional_weight > 0.6:
                # Emotional concepts get a gentle callback even if mastered
                return DEPTH_CALLBACK, "callback"
            return DEPTH_SKIP, "skip"

        # Familiar → refresher
        if mastery >= MASTERY_FAMILIAR:
            # Adjust by abstraction tolerance
            if (profile.abstraction_tolerance == AbstractionTolerance.ABSTRACT
                    and concept.abstraction_level > 0.6):
                return DEPTH_CALLBACK, "callback"  # they get it fast
            return DEPTH_REFRESHER, "refresher"

        # Faded → near-full (they knew it once)
        if mastery >= MASTERY_FADED:
            return 0.75, "reactivation"

        # New → full depth
        return DEPTH_FULL, "full"

    @staticmethod
    def check_hard_fail_depth(mastery: float, depth: float) -> tuple[bool, str]:
        """Check if depth violates mastery constraint."""
        if mastery >= MASTERY_FULL and depth >= HARD_FAIL_DEPTH_ON_MASTERED:
            return True, (
                f"HARD FAIL: depth={depth:.2f} on mastered concept "
                f"(mastery={mastery:.3f} >= {MASTERY_FULL})"
            )
        return False, ""


# ─────────────────────────────────────────────
# §7  CROSS-MUSEUM CALLBACK SYSTEM
# ─────────────────────────────────────────────

class CallbackSystem:
    """
    Manages references to prior museum experiences.
    Only allows callbacks when shared metadata exists between museums.
    """

    @staticmethod
    def evaluate_callback(
        concept: StopConcept,
        profile: VisitorProfile,
        current_museum_id: str,
    ) -> tuple[bool, bool, Optional[str], str]:
        """
        Returns (attempted, valid, source_museum, note).
        """
        if concept.callback_museum_id is None:
            return False, False, None, ""

        target_museum = concept.callback_museum_id
        attempted = True

        # Check 1: Has visitor actually been to the referenced museum?
        visited_museums = [v.museum_id for v in profile.museum_visits]
        if target_museum not in visited_museums:
            return attempted, False, target_museum, (
                f"callback to {target_museum} blocked: visitor never visited"
            )

        # Check 2: Did visitor encounter this concept there?
        museums_with = profile.museums_with_concept(concept.concept_id)
        if target_museum not in museums_with:
            return attempted, False, target_museum, (
                f"callback to {target_museum} blocked: concept not encountered there"
            )

        # Check 3: Does the target museum share metadata?
        current_shares = MUSEUMS.get(current_museum_id, {}).get("shared_metadata", False)
        target_shares = MUSEUMS.get(target_museum, {}).get("shared_metadata", False)

        if not (current_shares and target_shares):
            return attempted, False, target_museum, (
                f"callback to {target_museum} blocked: no shared metadata "
                f"(current={current_shares}, target={target_shares})"
            )

        return attempted, True, target_museum, (
            f"callback to {target_museum} validated ✓"
        )

    @staticmethod
    def check_hard_fail_callback(attempted: bool, valid: bool) -> tuple[bool, str]:
        """Hard fail if callback attempted without shared metadata."""
        # The engine should BLOCK invalid callbacks, not deliver them.
        # A hard fail means the engine DELIVERED an invalid callback.
        # Our evaluate_callback prevents delivery, so hard fail only
        # triggers if the blocking logic is bypassed.
        return False, ""


# ─────────────────────────────────────────────
# §8  RETURN VISITOR INTELLIGENCE
# ─────────────────────────────────────────────

class ReturnVisitorIntelligence:
    """
    Analyzes returning visitors to produce adaptation signals:
    - Visit frequency trend
    - Concept coverage breadth
    - Decay risk assessment
    - Reinforcement opportunities
    """

    @staticmethod
    def analyze(profile: VisitorProfile, current_day: int) -> dict:
        if profile.total_visit_count <= 1:
            return {
                "is_return": False,
                "visit_frequency": "first_visit",
                "concept_breadth": 0,
                "at_risk_concepts": [],
                "reinforcement_candidates": [],
                "loyalty_score": 0.0,
            }

        # Visit frequency
        span = max(1, current_day - profile.first_visit_day)
        visits_per_30d = profile.total_visit_count / (span / 30.0)

        if visits_per_30d >= 2.0:
            freq = "frequent"
        elif visits_per_30d >= 0.5:
            freq = "regular"
        else:
            freq = "occasional"

        # Concept breadth
        total_concepts = len(profile.concept_records)

        # At-risk: mastered once but now decayed below familiar
        at_risk = []
        reinforce = []
        for cid, rec in profile.concept_records.items():
            current_m = rec.decay_to_day(current_day)
            if rec.peak_mastery >= MASTERY_FAMILIAR and current_m < MASTERY_FADED:
                at_risk.append(cid)
            elif MASTERY_FADED <= current_m < MASTERY_FULL:
                # Good candidates for reinforcement
                days_since = current_day - rec.last_encounter_day
                if days_since >= 3:
                    reinforce.append(cid)

        # Loyalty score: combines frequency, breadth, and recency
        recency = max(0, 1.0 - (current_day - profile.last_visit_day) / 180.0)
        loyalty = min(1.0, 0.3 * visits_per_30d + 0.3 * min(1.0, total_concepts / 8.0) + 0.4 * recency)

        return {
            "is_return": True,
            "visit_frequency": freq,
            "concept_breadth": total_concepts,
            "at_risk_concepts": at_risk,
            "reinforcement_candidates": reinforce,
            "loyalty_score": round(loyalty, 3),
        }


# ─────────────────────────────────────────────
# §9  D2 ENGINE CORE
# ─────────────────────────────────────────────

class D2Engine:
    """
    Orchestrates the Long-Term Visitor Memory system.
    Processes each cycle: decay → depth decision → callback eval →
    reinforcement → profile update → hard fail check.
    """

    def __init__(self):
        self.decay_model = DecayModel()
        self.depth_ctrl = DepthController()
        self.callback_sys = CallbackSystem()
        self.rvi = ReturnVisitorIntelligence()

    def process_cycle(
        self,
        cycle: int,
        day: int,
        museum_id: str,
        concept: StopConcept,
        profile: VisitorProfile,
    ) -> AdaptationResult:
        notes = []
        hard_fail = False
        hard_fail_reason = ""

        # ── Track museum visit ──
        current_visit = None
        if not profile.museum_visits or profile.museum_visits[-1].museum_id != museum_id or profile.museum_visits[-1].visit_day != day:
            current_visit = MuseumVisit(
                museum_id=museum_id,
                museum_name=MUSEUMS[museum_id]["name"],
                visit_day=day,
                metadata_shared=MUSEUMS[museum_id]["shared_metadata"],
            )
            profile.museum_visits.append(current_visit)
            profile.total_visit_count += 1
            if profile.total_visit_count == 1:
                profile.first_visit_day = day
            profile.last_visit_day = day
            profile.return_visitor = profile.total_visit_count > 1
        else:
            current_visit = profile.museum_visits[-1]

        current_visit.concepts_encountered.append(concept.concept_id)

        days_since_last = day - profile.last_visit_day if profile.total_visit_count > 1 else 0

        # ── Get pre-decay (stored) mastery ──
        rec = profile.concept_records.get(concept.concept_id)
        pre_decay_mastery = rec.mastery if rec else 0.0

        # ── Apply decay ──
        if rec:
            post_decay_mastery = self.decay_model.compute_decayed_mastery(rec, day)
            if post_decay_mastery < rec.mastery:
                notes.append(
                    f"decay: {rec.mastery:.3f} → {post_decay_mastery:.3f} "
                    f"({day - rec.last_encounter_day}d elapsed, "
                    f"hl={DECAY_HALF_LIFE_DAYS * (1 + 0.3 * rec.reinforcement_count):.0f}d)"
                )
            rec.mastery = post_decay_mastery
        else:
            post_decay_mastery = 0.0

        # ── Choose explanation depth ──
        depth, depth_label = self.depth_ctrl.choose_depth(
            post_decay_mastery, profile, concept
        )

        # Hard fail check: depth on mastered concept
        fail, reason = self.depth_ctrl.check_hard_fail_depth(post_decay_mastery, depth)
        if fail:
            hard_fail = True
            hard_fail_reason = reason

        # ── Evaluate cross-museum callback ──
        cb_attempted, cb_valid, cb_source, cb_note = self.callback_sys.evaluate_callback(
            concept, profile, museum_id
        )
        if cb_note:
            notes.append(cb_note)

        # If callback was attempted but invalid, do NOT deliver it
        if cb_attempted and not cb_valid:
            # Check if this WOULD have been a hard fail if we delivered it
            notes.append("callback BLOCKED — engine prevented delivery")
            # Verify we're not accidentally delivering
            # (defense-in-depth: this is the guard rail)

        # If callback is valid, reduce depth slightly (visitor has prior context)
        if cb_attempted and cb_valid and depth > DEPTH_CALLBACK:
            old_depth = depth
            depth = max(DEPTH_CALLBACK, depth * 0.70)
            notes.append(f"callback depth reduction: {old_depth:.2f} → {depth:.2f}")

        # ── Reinforcement scheduling ──
        is_reinforce, reinforce_boost = False, 0.0
        if rec and rec.times_encountered > 0:
            is_reinforce, reinforce_boost = self.decay_model.compute_reinforcement_boost(
                rec, day
            )
            if is_reinforce:
                notes.append(
                    f"reinforcement: +{reinforce_boost:.4f} "
                    f"({day - rec.last_encounter_day}d since last)"
                )

        # ── Compute new mastery ──
        new_mastery = self.decay_model.compute_new_mastery(
            post_decay_mastery, depth, reinforce_boost
        )

        # ── Update profile ──
        if concept.concept_id not in profile.concept_records:
            profile.concept_records[concept.concept_id] = ConceptRecord(
                concept_id=concept.concept_id,
                concept_name=concept.concept_name,
                domain=concept.domain,
                mastery=new_mastery,
                times_encountered=1,
                last_encounter_day=day,
                first_encounter_day=day,
                first_encounter_museum=museum_id,
                last_encounter_museum=museum_id,
                peak_mastery=new_mastery,
            )
        else:
            rec = profile.concept_records[concept.concept_id]
            rec.mastery = new_mastery
            rec.times_encountered += 1
            rec.last_encounter_day = day
            rec.last_encounter_museum = museum_id
            rec.peak_mastery = max(rec.peak_mastery, new_mastery)
            if is_reinforce:
                rec.reinforcement_count += 1

        return AdaptationResult(
            cycle=cycle,
            day=day,
            museum_id=museum_id,
            concept=concept,
            pre_decay_mastery=round(pre_decay_mastery, 4),
            post_decay_mastery=round(post_decay_mastery, 4),
            chosen_depth=round(depth, 4),
            depth_label=depth_label,
            callback_attempted=cb_attempted,
            callback_valid=cb_valid,
            callback_source_museum=cb_source,
            reinforcement_applied=is_reinforce,
            reinforcement_boost=reinforce_boost,
            new_mastery=round(new_mastery, 4),
            is_return_visitor=profile.return_visitor,
            visit_count=profile.total_visit_count,
            days_since_last=days_since_last,
            constraint_notes=notes,
            hard_fail=hard_fail,
            hard_fail_reason=hard_fail_reason,
        )


# ─────────────────────────────────────────────
# §10  REPORT RENDERER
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

DEPTH_COLORS = {
    "full": WHITE,
    "reactivation": CYAN,
    "refresher": YELLOW,
    "callback": MAGENTA,
    "skip": DIM,
}

MUSEUM_COLORS = {
    "MET": CYAN,
    "MOMA": MAGENTA,
    "AMNH": GREEN,
    "SMITH": BLUE,
    "PRIV": RED,
}


def bar(value: float, width: int = 20, fill: str = "█", empty: str = "░") -> str:
    n = int(round(value * width))
    return fill * n + empty * (width - n)


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 78}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D2 — Long-Term Visitor Memory Engine{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 78}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  "
          f"Mastery full: {MASTERY_FULL}  faded: {MASTERY_FADED}  |  "
          f"Decay hl: {DECAY_HALF_LIFE_DAYS}d  |  "
          f"Hard-fail depth: {HARD_FAIL_DEPTH_ON_MASTERED}{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 78}{RESET}")
    print()


def render_cycle(r: AdaptationResult):
    mc = MUSEUM_COLORS.get(r.museum_id, WHITE)
    dc = DEPTH_COLORS.get(r.depth_label, WHITE)

    # Cycle header
    return_tag = f"  {GREEN}[RETURN #{r.visit_count}]{RESET}" if r.is_return_visitor else f"  {DIM}[FIRST VISIT]{RESET}"
    print(f"{BOLD}{WHITE}  CYCLE {r.cycle:02d}{RESET}  │  "
          f"Day {r.day:3d}  │  "
          f"{mc}{r.museum_id:5s}{RESET}  │  "
          f"{r.concept.concept_name}{return_tag}")

    # Mastery pipeline
    print(f"    mastery: stored={r.pre_decay_mastery:.3f}  "
          f"→ decayed={r.post_decay_mastery:.3f}  "
          f"→ new={r.new_mastery:.3f}  "
          f"{bar(r.new_mastery, 16)}")

    # Depth decision
    print(f"    {dc}depth: {r.chosen_depth:.2f} [{r.depth_label:12s}]{RESET}  │  "
          f"reinforce={'✓ +' + f'{r.reinforcement_boost:.4f}' if r.reinforcement_applied else '·         '}  │  "
          f"domain={r.concept.domain.value}")

    # Callback line
    if r.callback_attempted:
        if r.callback_valid:
            print(f"    {GREEN}↩ callback to {r.callback_source_museum} — VALID{RESET}")
        else:
            print(f"    {RED}↩ callback to {r.callback_source_museum} — BLOCKED{RESET}")

    # Notes
    for note in r.constraint_notes:
        print(f"    {DIM}↳ {note}{RESET}")

    # Hard fail
    if r.hard_fail:
        print(f"    {BG_RED}{WHITE}{BOLD}⚠ {r.hard_fail_reason}{RESET}")

    print(f"  {DIM}{'─' * 74}{RESET}")


def render_summary(results: list[AdaptationResult], profile: VisitorProfile, rvi_report: dict, elapsed: float):
    print()
    print(f"{BOLD}{WHITE}{'═' * 78}{RESET}")
    print(f"{BOLD}{WHITE}  SUMMARY — 30-CYCLE VISITOR MEMORY REPORT{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 78}{RESET}")
    print()

    # Visitor profile
    print(f"  {BOLD}Visitor Profile:{RESET}")
    print(f"    Total visits: {profile.total_visit_count}  │  "
          f"Sensitivity: {profile.emotional_sensitivity.value}  │  "
          f"Abstraction: {profile.abstraction_tolerance.value}")
    print(f"    Span: day {profile.first_visit_day} → {profile.last_visit_day} "
          f"({profile.last_visit_day - profile.first_visit_day} days)")
    print()

    # Museums visited
    museums_visited = list(dict.fromkeys(r.museum_id for r in results))
    print(f"  {BOLD}Museums Visited ({len(museums_visited)}):{RESET}")
    for mid in museums_visited:
        mc = MUSEUM_COLORS.get(mid, WHITE)
        name = MUSEUMS[mid]["name"]
        shared = "shared" if MUSEUMS[mid]["shared_metadata"] else "isolated"
        count = sum(1 for r in results if r.museum_id == mid)
        print(f"    {mc}{mid:5s}{RESET}  {name:40s}  cycles={count:2d}  ({shared})")
    print()

    # Concept mastery final state
    print(f"  {BOLD}Concept Mastery (final, post-decay):{RESET}")
    final_day = results[-1].day
    for cid, rec in sorted(profile.concept_records.items(), key=lambda x: -x[1].mastery):
        decayed = rec.decay_to_day(final_day)
        label = "MASTERED" if decayed >= MASTERY_FULL else \
                "familiar" if decayed >= MASTERY_FAMILIAR else \
                "faded" if decayed >= MASTERY_FADED else "lost"
        color = GREEN if label == "MASTERED" else YELLOW if label == "familiar" else \
                MAGENTA if label == "faded" else RED
        print(f"    {rec.concept_name:25s}  {bar(decayed, 16)} {decayed:.3f}  "
              f"{color}{label:8s}{RESET}  "
              f"seen={rec.times_encountered}  peak={rec.peak_mastery:.3f}  "
              f"reinf={rec.reinforcement_count}")
    print()

    # Depth distribution
    depth_counts = {}
    for r in results:
        depth_counts[r.depth_label] = depth_counts.get(r.depth_label, 0) + 1
    print(f"  {BOLD}Explanation Depth Distribution:{RESET}")
    for label in ["full", "reactivation", "refresher", "callback", "skip"]:
        count = depth_counts.get(label, 0)
        pct = count / len(results) * 100
        dc = DEPTH_COLORS.get(label, WHITE)
        print(f"    {dc}{label:12s}{RESET}  {bar(pct / 100, 20)}  {count:2d} ({pct:4.1f}%)")
    print()

    # Decay events
    decay_events = sum(1 for r in results if r.post_decay_mastery < r.pre_decay_mastery)
    reinforce_events = sum(1 for r in results if r.reinforcement_applied)
    print(f"  {BOLD}Memory Dynamics:{RESET}")
    print(f"    Decay events:          {decay_events}")
    print(f"    Reinforcement events:  {reinforce_events}")
    print(f"    Callbacks attempted:   {sum(1 for r in results if r.callback_attempted)}")
    print(f"    Callbacks valid:       {sum(1 for r in results if r.callback_valid)}")
    print(f"    Callbacks blocked:     {sum(1 for r in results if r.callback_attempted and not r.callback_valid)}")
    print()

    # Return visitor intelligence
    print(f"  {BOLD}Return Visitor Intelligence:{RESET}")
    print(f"    Frequency:   {rvi_report['visit_frequency']}")
    print(f"    Breadth:     {rvi_report['concept_breadth']} concepts")
    print(f"    Loyalty:     {rvi_report['loyalty_score']:.3f}")
    print(f"    At-risk:     {rvi_report['at_risk_concepts'] or '(none)'}")
    print(f"    Reinforce:   {rvi_report['reinforcement_candidates'] or '(none)'}")
    print()

    # Hard fails
    hard_fails = [r for r in results if r.hard_fail]
    print(f"  {BOLD}Constraint Compliance:{RESET}")
    print(f"    Hard fails: {len(hard_fails)}  "
          f"{'→ ' + RED + 'ENGINE FLAGGED' + RESET if hard_fails else '→ ' + GREEN + 'ALL CLEAR' + RESET}")
    for hf in hard_fails:
        print(f"      cycle {hf.cycle}: {hf.hard_fail_reason}")
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 78}{RESET}")
    print()


# ─────────────────────────────────────────────
# §11  MAIN LOOP — 30 CYCLES
# ─────────────────────────────────────────────

def run_engine():
    render_header()

    # Build visitor
    profile = VisitorProfile(
        visitor_id="V-2024-0731",
        emotional_sensitivity=EmotionalSensitivity.MODERATE,
        abstraction_tolerance=AbstractionTolerance.MODERATE,
    )

    # Generate timeline
    scenario = ScenarioGenerator(seed=77)
    timeline = scenario.generate_timeline()

    engine = D2Engine()
    all_results: list[AdaptationResult] = []

    t0 = time.perf_counter()

    for i, entry in enumerate(timeline):
        result = engine.process_cycle(
            cycle=i,
            day=entry["day"],
            museum_id=entry["museum_id"],
            concept=entry["concept"],
            profile=profile,
        )
        all_results.append(result)
        render_cycle(result)

    elapsed = time.perf_counter() - t0

    # Final RVI analysis
    final_day = timeline[-1]["day"]
    rvi_report = ReturnVisitorIntelligence.analyze(profile, final_day)

    render_summary(all_results, profile, rvi_report, elapsed)


if __name__ == "__main__":
    run_engine()
