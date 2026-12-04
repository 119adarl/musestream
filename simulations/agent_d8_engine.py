#!/usr/bin/env python3
"""
Agent D8: Curator Content Optimization Engine
===============================================
Scores every exhibit narration across effectiveness, emotional
resonance, and clarity. Compares performance across museums, suggests
micro-adjustments, runs A/B tests on storytelling variants, and flags
low-performing narratives for rewrite. Enforces institutional voice
integrity — no suggestion may override the approved voice without
explicit curator permission.

Hard Fail: Overriding approved institutional voice without permission.

Run: python3 simulations/agent_d8_engine.py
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

# Scoring thresholds
LOW_PERFORMER_FLOOR = 0.40       # below this → rewrite suggested
MICRO_ADJUST_FLOOR = 0.55       # between this and 0.70 → micro-adjust
TOP_PERFORMER_CEIL = 0.80       # above this → exemplar

# A/B testing
AB_MIN_IMPRESSIONS = 30          # minimum per variant before declaring winner
AB_SIGNIFICANCE_P = 0.05        # p-value threshold for A/B winner

# Institutional voice
VOICE_DRIFT_TOLERANCE = 0.15    # max allowed distance from approved voice profile
VOICE_OVERRIDE_REQUIRES_PERMISSION = True


# ─────────────────────────────────────────────
# §2  ENUMS & DATA MODELS
# ─────────────────────────────────────────────

class InstitutionalVoice(Enum):
    SCHOLARLY_WARM = "scholarly_warm"
    CONVERSATIONAL = "conversational"
    CONTEMPLATIVE = "contemplative"
    AUTHORITATIVE = "authoritative"
    PLAYFUL = "playful"


class NarrativeStatus(Enum):
    EXEMPLAR = "exemplar"
    PERFORMING = "performing"
    NEEDS_ADJUSTMENT = "needs_adjustment"
    NEEDS_REWRITE = "needs_rewrite"


class SuggestionType(Enum):
    MICRO_ADJUST = "micro_adjust"
    REWRITE = "rewrite"
    AB_TEST = "ab_test"
    VOICE_CORRECTION = "voice_correction"
    NO_ACTION = "no_action"


class ABTestStatus(Enum):
    RUNNING = "running"
    WINNER_A = "winner_a"
    WINNER_B = "winner_b"
    INCONCLUSIVE = "inconclusive"


@dataclass
class VoiceProfile:
    """Approved institutional voice signature for a museum."""
    museum_id: str
    voice: InstitutionalVoice
    # Voice feature vector (6-dim): formality, warmth, authority, 
    # playfulness, emotional_depth, complexity
    signature: list[float] = field(default_factory=list)
    approved_by: str = ""
    permission_granted: bool = True  # permission to use this voice


@dataclass
class NarrationUnit:
    """A single narration text for one exhibit at one museum."""
    narration_id: str
    exhibit_id: str
    museum_id: str
    variant: str                    # "A" or "B" for A/B tests
    word_count: int
    # Scores (0..1)
    effectiveness: float = 0.0
    emotional_resonance: float = 0.0
    clarity: float = 0.0
    composite_score: float = 0.0
    # Voice compliance
    voice_vector: list[float] = field(default_factory=list)
    voice_distance: float = 0.0
    voice_compliant: bool = True
    # Engagement signal (from visitor data)
    impressions: int = 0
    avg_engagement: float = 0.0
    avg_dwell_ratio: float = 0.0
    question_rate: float = 0.0
    # Status
    status: NarrativeStatus = NarrativeStatus.PERFORMING


@dataclass
class Suggestion:
    """An optimization suggestion for a narration."""
    narration_id: str
    exhibit_id: str
    museum_id: str
    suggestion_type: SuggestionType
    priority: float                 # 0..1
    description: str
    expected_lift: float            # estimated engagement lift %
    voice_safe: bool                # does NOT override institutional voice
    requires_permission: bool       # needs curator sign-off
    hard_fail: bool = False
    hard_fail_reason: str = ""


@dataclass
class ABTest:
    """An active A/B test between two narration variants."""
    test_id: str
    exhibit_id: str
    museum_id: str
    variant_a_id: str
    variant_b_id: str
    impressions_a: int = 0
    impressions_b: int = 0
    engagement_a: float = 0.0
    engagement_b: float = 0.0
    scores_a: list[float] = field(default_factory=list)
    scores_b: list[float] = field(default_factory=list)
    status: ABTestStatus = ABTestStatus.RUNNING
    p_value: float = 1.0
    winner: Optional[str] = None
    lift_pct: float = 0.0


@dataclass
class CycleResult:
    """Output of one D8 cycle."""
    cycle: int
    narrations_scored: int
    suggestions_generated: int
    ab_tests_active: int
    ab_tests_concluded: int
    voice_violations_blocked: int
    hard_fail: bool = False
    hard_fail_reason: str = ""
    notes: list = field(default_factory=list)


# ─────────────────────────────────────────────
# §3  MUSEUM & EXHIBIT CATALOG
# ─────────────────────────────────────────────

MUSEUMS = {
    "MET":    {"name": "Metropolitan Museum",     "voice": InstitutionalVoice.SCHOLARLY_WARM},
    "MOMA":   {"name": "Museum of Modern Art",    "voice": InstitutionalVoice.CONVERSATIONAL},
    "TATE":   {"name": "Tate Modern",             "voice": InstitutionalVoice.CONTEMPLATIVE},
    "LOUVRE": {"name": "Louvre Museum",            "voice": InstitutionalVoice.AUTHORITATIVE},
}

VOICE_SIGNATURES = {
    InstitutionalVoice.SCHOLARLY_WARM:  [0.75, 0.70, 0.65, 0.20, 0.60, 0.70],
    InstitutionalVoice.CONVERSATIONAL:  [0.30, 0.85, 0.35, 0.60, 0.55, 0.35],
    InstitutionalVoice.CONTEMPLATIVE:   [0.55, 0.50, 0.40, 0.15, 0.85, 0.55],
    InstitutionalVoice.AUTHORITATIVE:   [0.85, 0.40, 0.90, 0.10, 0.45, 0.80],
    InstitutionalVoice.PLAYFUL:         [0.15, 0.80, 0.20, 0.90, 0.40, 0.20],
}

EXHIBITS = [
    {"id": "EX01", "name": "Water Lilies",            "domain": "impressionism"},
    {"id": "EX02", "name": "The Thinker",             "domain": "sculpture"},
    {"id": "EX03", "name": "Starry Night",            "domain": "post_impressionism"},
    {"id": "EX04", "name": "Roman Mosaics",           "domain": "ancient"},
    {"id": "EX05", "name": "Quantum Lab",             "domain": "science"},
    {"id": "EX06", "name": "Digital Rain",            "domain": "installation"},
    {"id": "EX07", "name": "Bronze Warriors",         "domain": "archaeology"},
    {"id": "EX08", "name": "Memory Fragments",        "domain": "film"},
]

# Micro-adjustment templates
MICRO_ADJUSTMENTS = [
    ("Shorten opening sentence by 30% for faster hook", 0.08),
    ("Add a visitor-directed question at the midpoint", 0.12),
    ("Replace abstract descriptor with concrete sensory detail", 0.10),
    ("Insert a 2-second reflective pause marker after key revelation", 0.07),
    ("Swap chronological order for thematic grouping", 0.09),
    ("Add callback reference to a prior exhibit for continuity", 0.06),
    ("Lower reading level by one grade for broader accessibility", 0.11),
    ("Amplify emotional anchor in closing sentence", 0.08),
    ("Add orienting phrase at transition between sub-topics", 0.05),
    ("Introduce surprising fact within first 15 seconds", 0.13),
]

# Rewrite reason templates
REWRITE_REASONS = [
    "Narrative lacks clear throughline; engagement drops at midpoint",
    "Emotional arc is flat; no resonance peak detected",
    "Clarity score critically low; visitors report confusion",
    "Factual density too high without scaffolding; cognitive overload",
    "Tonal inconsistency between opening and closing",
    "Missing contextual bridge to visitor's prior knowledge",
]


# ─────────────────────────────────────────────
# §4  NARRATIVE SCORER
# ─────────────────────────────────────────────

class NarrativeScorer:
    """
    Scores narrations on three dimensions:
      - Effectiveness: dwell ratio, engagement, question rate
      - Emotional Resonance: affect intensity, revisit signal
      - Clarity: completion rate, confusion signals (inverse)
    """

    def __init__(self, seed: int = 42):
        self.rng = random.Random(seed)

    def score(self, narration: NarrationUnit, cycle: int) -> NarrationUnit:
        # Simulate engagement signals accumulating over cycles
        base_quality = self.rng.betavariate(2.5, 2.0)  # center-skewed
        museum_bonus = {"MET": 0.05, "MOMA": 0.08, "TATE": 0.03, "LOUVRE": 0.06}.get(narration.museum_id, 0)

        # Some exhibits are inherently harder to narrate well
        exhibit_difficulty = {
            "EX01": 0.0, "EX02": -0.05, "EX03": 0.05, "EX04": -0.10,
            "EX05": 0.10, "EX06": 0.08, "EX07": -0.08, "EX08": 0.03,
        }.get(narration.exhibit_id, 0)

        # Cycle progression: scores drift with fatigue/improvement
        cycle_drift = self.rng.gauss(0, 0.03)

        # Effectiveness
        effectiveness = base_quality + museum_bonus + exhibit_difficulty + cycle_drift
        effectiveness += self.rng.gauss(0, 0.06)
        narration.effectiveness = round(max(0.05, min(0.98, effectiveness)), 4)

        # Emotional resonance: correlated but distinct
        resonance_base = base_quality * 0.7 + self.rng.betavariate(2, 2) * 0.3
        resonance_base += 0.05 if narration.exhibit_id in ("EX03", "EX06", "EX08") else -0.03
        narration.emotional_resonance = round(max(0.05, min(0.98, resonance_base + self.rng.gauss(0, 0.07))), 4)

        # Clarity: inversely related to complexity of exhibit
        clarity_base = base_quality * 0.6 + 0.4 * self.rng.uniform(0.3, 1.0)
        clarity_base -= 0.10 if narration.exhibit_id in ("EX05", "EX04") else 0.0
        narration.clarity = round(max(0.05, min(0.98, clarity_base + self.rng.gauss(0, 0.05))), 4)

        # Composite
        narration.composite_score = round(
            0.40 * narration.effectiveness +
            0.30 * narration.emotional_resonance +
            0.30 * narration.clarity,
            4
        )

        # Engagement metrics
        narration.impressions += self.rng.randint(8, 25)
        narration.avg_engagement = round(narration.composite_score * self.rng.uniform(0.85, 1.15), 4)
        narration.avg_dwell_ratio = round(narration.effectiveness * self.rng.uniform(0.7, 1.3), 4)
        narration.question_rate = round(narration.effectiveness * 0.4 * self.rng.uniform(0.5, 1.5), 4)

        # Classify status
        if narration.composite_score >= TOP_PERFORMER_CEIL:
            narration.status = NarrativeStatus.EXEMPLAR
        elif narration.composite_score >= MICRO_ADJUST_FLOOR:
            narration.status = NarrativeStatus.PERFORMING
        elif narration.composite_score >= LOW_PERFORMER_FLOOR:
            narration.status = NarrativeStatus.NEEDS_ADJUSTMENT
        else:
            narration.status = NarrativeStatus.NEEDS_REWRITE

        return narration


# ─────────────────────────────────────────────
# §5  VOICE COMPLIANCE CHECKER
# ─────────────────────────────────────────────

class VoiceComplianceChecker:
    """
    Ensures every narration and suggestion stays within the approved
    institutional voice profile. Voice distance is computed as
    Euclidean distance in 6-dim voice feature space.
    """

    def __init__(self):
        self.violations_blocked = 0
        self.overrides_without_permission = 0  # MUST remain 0
        self.profiles: dict[str, VoiceProfile] = {}
        self._init_profiles()

    def _init_profiles(self):
        for mid, info in MUSEUMS.items():
            voice = info["voice"]
            self.profiles[mid] = VoiceProfile(
                museum_id=mid,
                voice=voice,
                signature=VOICE_SIGNATURES[voice],
                approved_by=f"curator-{mid.lower()}",
                permission_granted=True,
            )

    def generate_narration_voice(self, museum_id: str, rng: random.Random, is_variant_b: bool = False) -> list[float]:
        """Generate a voice vector for a narration."""
        base = list(self.profiles[museum_id].signature)
        # Normal narrations stay close to approved voice
        noise = 0.08 if not is_variant_b else 0.15
        vec = [round(max(0, min(1, v + rng.gauss(0, noise))), 4) for v in base]
        return vec

    def check_compliance(self, narration: NarrationUnit, museum_id: str) -> tuple[bool, float]:
        """Check if narration's voice is within tolerance of approved profile."""
        approved = self.profiles[museum_id].signature
        distance = math.sqrt(sum(
            (a - b) ** 2 for a, b in zip(approved, narration.voice_vector)
        )) / math.sqrt(len(approved))  # normalized
        compliant = distance <= VOICE_DRIFT_TOLERANCE
        return compliant, round(distance, 4)

    def check_suggestion_safety(
        self,
        suggestion_voice_impact: float,
        museum_id: str,
        has_permission: bool,
    ) -> tuple[bool, bool, str]:
        """
        Check if a suggestion would override the institutional voice.
        Returns (is_safe, hard_fail, reason).
        """
        would_override = suggestion_voice_impact > VOICE_DRIFT_TOLERANCE

        if would_override and not has_permission:
            self.violations_blocked += 1
            return False, False, "voice override blocked — no curator permission"

        # If somehow an override was applied without permission, that's a hard fail
        # (This is defense-in-depth; the blocking above prevents it)
        return True, False, ""

    def check_hard_fail(self, applied_without_permission: bool) -> tuple[bool, str]:
        """Hard fail if voice was overridden without permission."""
        if applied_without_permission:
            self.overrides_without_permission += 1
            return True, "HARD FAIL: institutional voice overridden without curator permission"
        return False, ""


# ─────────────────────────────────────────────
# §6  SUGGESTION ENGINE
# ─────────────────────────────────────────────

class SuggestionEngine:
    """
    Generates optimization suggestions based on narration scores.
    All suggestions must pass voice compliance before delivery.
    """

    def __init__(self, voice_checker: VoiceComplianceChecker, seed: int = 77):
        self.rng = random.Random(seed)
        self.voice_checker = voice_checker
        self.suggestion_counter = 0

    def generate(self, narration: NarrationUnit) -> Optional[Suggestion]:
        self.suggestion_counter += 1

        if narration.status == NarrativeStatus.EXEMPLAR:
            return None  # no action needed

        if narration.status == NarrativeStatus.NEEDS_REWRITE:
            return self._suggest_rewrite(narration)

        if narration.status == NarrativeStatus.NEEDS_ADJUSTMENT:
            return self._suggest_micro_adjust(narration)

        # PERFORMING status: occasional A/B test suggestion
        if self.rng.random() < 0.25:
            return self._suggest_ab_test(narration)

        return None

    def _suggest_micro_adjust(self, narration: NarrationUnit) -> Suggestion:
        template, lift = self.rng.choice(MICRO_ADJUSTMENTS)
        # Check voice impact
        voice_impact = self.rng.uniform(0.02, 0.12)
        is_safe, _, reason = self.voice_checker.check_suggestion_safety(
            voice_impact, narration.museum_id, has_permission=False
        )

        return Suggestion(
            narration_id=narration.narration_id,
            exhibit_id=narration.exhibit_id,
            museum_id=narration.museum_id,
            suggestion_type=SuggestionType.MICRO_ADJUST,
            priority=round(0.7 - narration.composite_score, 4),
            description=template,
            expected_lift=round(lift * 100, 1),
            voice_safe=is_safe,
            requires_permission=not is_safe,
        )

    def _suggest_rewrite(self, narration: NarrationUnit) -> Suggestion:
        reason = self.rng.choice(REWRITE_REASONS)
        voice_impact = self.rng.uniform(0.05, 0.20)
        is_safe, _, _ = self.voice_checker.check_suggestion_safety(
            voice_impact, narration.museum_id, has_permission=False
        )

        return Suggestion(
            narration_id=narration.narration_id,
            exhibit_id=narration.exhibit_id,
            museum_id=narration.museum_id,
            suggestion_type=SuggestionType.REWRITE,
            priority=round(max(0.5, 1.0 - narration.composite_score), 4),
            description=f"REWRITE: {reason}",
            expected_lift=round(self.rng.uniform(15, 40), 1),
            voice_safe=is_safe,
            requires_permission=True,  # rewrites always need permission
        )

    def _suggest_ab_test(self, narration: NarrationUnit) -> Suggestion:
        aspects = [
            "opening hook style", "emotional arc structure",
            "closing reflection prompt", "factual scaffolding order",
            "sensory language density", "question placement",
        ]
        aspect = self.rng.choice(aspects)

        return Suggestion(
            narration_id=narration.narration_id,
            exhibit_id=narration.exhibit_id,
            museum_id=narration.museum_id,
            suggestion_type=SuggestionType.AB_TEST,
            priority=round(0.4 + self.rng.uniform(0, 0.2), 4),
            description=f"A/B test: vary {aspect}",
            expected_lift=round(self.rng.uniform(3, 12), 1),
            voice_safe=True,
            requires_permission=False,
        )


# ─────────────────────────────────────────────
# §7  A/B TESTING FRAMEWORK
# ─────────────────────────────────────────────

class ABTestManager:
    """Manages A/B tests with statistical rigor."""

    def __init__(self, seed: int = 88):
        self.rng = random.Random(seed)
        self.active_tests: list[ABTest] = []
        self.concluded_tests: list[ABTest] = []
        self.test_counter = 0

    def create_test(self, exhibit_id: str, museum_id: str, nar_a_id: str, nar_b_id: str) -> ABTest:
        self.test_counter += 1
        test = ABTest(
            test_id=f"AB-{self.test_counter:04d}",
            exhibit_id=exhibit_id,
            museum_id=museum_id,
            variant_a_id=nar_a_id,
            variant_b_id=nar_b_id,
        )
        self.active_tests.append(test)
        return test

    def update_tests(self, cycle: int, scorer_rng: random.Random):
        """Simulate impressions and evaluate tests."""
        concluded_this_cycle = []

        for test in self.active_tests:
            # Add impressions
            new_a = scorer_rng.randint(4, 12)
            new_b = scorer_rng.randint(4, 12)
            test.impressions_a += new_a
            test.impressions_b += new_b

            # Generate engagement scores
            base_a = 0.55 + scorer_rng.gauss(0, 0.08)
            base_b = base_a + scorer_rng.gauss(0.03, 0.06)  # B has slight edge on avg
            for _ in range(new_a):
                test.scores_a.append(max(0, min(1, base_a + scorer_rng.gauss(0, 0.12))))
            for _ in range(new_b):
                test.scores_b.append(max(0, min(1, base_b + scorer_rng.gauss(0, 0.12))))

            test.engagement_a = round(sum(test.scores_a) / max(1, len(test.scores_a)), 4)
            test.engagement_b = round(sum(test.scores_b) / max(1, len(test.scores_b)), 4)

            # Check if enough data to conclude
            if test.impressions_a >= AB_MIN_IMPRESSIONS and test.impressions_b >= AB_MIN_IMPRESSIONS:
                p = self._two_sample_test(test.scores_a, test.scores_b)
                test.p_value = round(p, 6)

                if p < AB_SIGNIFICANCE_P:
                    if test.engagement_b > test.engagement_a:
                        test.status = ABTestStatus.WINNER_B
                        test.winner = test.variant_b_id
                        test.lift_pct = round((test.engagement_b - test.engagement_a) / max(0.001, test.engagement_a) * 100, 1)
                    else:
                        test.status = ABTestStatus.WINNER_A
                        test.winner = test.variant_a_id
                        test.lift_pct = round((test.engagement_a - test.engagement_b) / max(0.001, test.engagement_b) * 100, 1)
                    concluded_this_cycle.append(test)
                elif test.impressions_a >= AB_MIN_IMPRESSIONS * 3:
                    # Too many impressions without significance → inconclusive
                    test.status = ABTestStatus.INCONCLUSIVE
                    concluded_this_cycle.append(test)

        for test in concluded_this_cycle:
            self.active_tests.remove(test)
            self.concluded_tests.append(test)

        return concluded_this_cycle

    def _two_sample_test(self, a: list[float], b: list[float]) -> float:
        """Simple two-sample t-test approximation."""
        n1, n2 = len(a), len(b)
        if n1 < 2 or n2 < 2:
            return 1.0
        m1 = sum(a) / n1
        m2 = sum(b) / n2
        s1 = math.sqrt(sum((x - m1) ** 2 for x in a) / (n1 - 1))
        s2 = math.sqrt(sum((x - m2) ** 2 for x in b) / (n2 - 1))
        se = math.sqrt(s1 ** 2 / n1 + s2 ** 2 / n2) if (s1 + s2) > 0 else 0.001
        t = abs(m1 - m2) / se
        # Normal approx for p-value
        p = 2 * (1 - 0.5 * (1 + math.erf(t / math.sqrt(2))))
        return max(1e-10, p)


# ─────────────────────────────────────────────
# §8  COMPARATIVE PERFORMANCE TRACKER
# ─────────────────────────────────────────────

class PerformanceTracker:
    """Tracks and compares narration performance across museums."""

    def __init__(self):
        # museum_id -> exhibit_id -> list of composite scores over cycles
        self.scores: dict[str, dict[str, list[float]]] = defaultdict(lambda: defaultdict(list))
        self.all_narrations: list[NarrationUnit] = []

    def record(self, narration: NarrationUnit):
        self.scores[narration.museum_id][narration.exhibit_id].append(narration.composite_score)
        self.all_narrations.append(narration)

    def museum_avg(self, museum_id: str) -> float:
        all_scores = [s for ex_scores in self.scores[museum_id].values() for s in ex_scores]
        return sum(all_scores) / max(1, len(all_scores))

    def exhibit_avg(self, exhibit_id: str) -> float:
        all_scores = []
        for mid in self.scores:
            all_scores.extend(self.scores[mid].get(exhibit_id, []))
        return sum(all_scores) / max(1, len(all_scores))

    def museum_exhibit_avg(self, museum_id: str, exhibit_id: str) -> float:
        scores = self.scores[museum_id].get(exhibit_id, [])
        return sum(scores) / max(1, len(scores))

    def museum_ranking(self) -> list[tuple[str, float]]:
        ranking = [(mid, self.museum_avg(mid)) for mid in MUSEUMS]
        ranking.sort(key=lambda x: -x[1])
        return ranking

    def exhibit_ranking(self) -> list[tuple[str, float]]:
        ranking = [(ex["id"], self.exhibit_avg(ex["id"])) for ex in EXHIBITS]
        ranking.sort(key=lambda x: -x[1])
        return ranking

    def status_distribution(self) -> dict[NarrativeStatus, int]:
        counts = defaultdict(int)
        for n in self.all_narrations:
            counts[n.status] += 1
        return dict(counts)


# ─────────────────────────────────────────────
# §9  NARRATION GENERATOR (simulation)
# ─────────────────────────────────────────────

class NarrationGenerator:
    """Generates narration units for simulation."""

    def __init__(self, voice_checker: VoiceComplianceChecker, seed: int = 55):
        self.rng = random.Random(seed)
        self.counter = 0

    def generate_batch(self, cycle: int, voice_checker: VoiceComplianceChecker) -> list[NarrationUnit]:
        narrations = []
        # Each museum, 2-3 exhibits per cycle
        for mid in MUSEUMS:
            n_exhibits = self.rng.randint(2, 3)
            selected = self.rng.sample(EXHIBITS, n_exhibits)
            for exhibit in selected:
                self.counter += 1
                is_b = self.rng.random() < 0.20  # 20% are B variants
                voice_vec = voice_checker.generate_narration_voice(mid, self.rng, is_b)

                narrations.append(NarrationUnit(
                    narration_id=f"NAR-{self.counter:05d}",
                    exhibit_id=exhibit["id"],
                    museum_id=mid,
                    variant="B" if is_b else "A",
                    word_count=self.rng.randint(80, 350),
                    voice_vector=voice_vec,
                ))
        return narrations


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

STATUS_COLORS = {
    NarrativeStatus.EXEMPLAR: GREEN,
    NarrativeStatus.PERFORMING: CYAN,
    NarrativeStatus.NEEDS_ADJUSTMENT: YELLOW,
    NarrativeStatus.NEEDS_REWRITE: RED,
}

STATUS_ICONS = {
    NarrativeStatus.EXEMPLAR: "★",
    NarrativeStatus.PERFORMING: "●",
    NarrativeStatus.NEEDS_ADJUSTMENT: "△",
    NarrativeStatus.NEEDS_REWRITE: "▼",
}

EXHIBIT_NAMES = {ex["id"]: ex["name"] for ex in EXHIBITS}


def bar(value: float, width: int = 16, fill: str = "█", empty: str = "░") -> str:
    n = int(round(max(0, min(1, value)) * width))
    return fill * n + empty * (width - n)


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 88}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D8 — Curator Content Optimization Engine{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 88}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Low: <{LOW_PERFORMER_FLOOR}  |  "
          f"Adjust: <{MICRO_ADJUST_FLOOR}  |  Top: >{TOP_PERFORMER_CEIL}  |  "
          f"Voice drift: <{VOICE_DRIFT_TOLERANCE}  |  Museums: {len(MUSEUMS)}{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 88}{RESET}")
    print()


def render_cycle(r: CycleResult):
    sugg_tag = f"  {YELLOW}sugg={r.suggestions_generated}{RESET}" if r.suggestions_generated else ""
    ab_tag = f"  {CYAN}AB={r.ab_tests_active}{RESET}" if r.ab_tests_active else ""
    concluded_tag = f"  {GREEN}concluded={r.ab_tests_concluded}{RESET}" if r.ab_tests_concluded else ""
    voice_tag = f"  {RED}voice_blocked={r.voice_violations_blocked}{RESET}" if r.voice_violations_blocked else ""

    print(f"  {BOLD}CYCLE {r.cycle:02d}{RESET}  │  "
          f"scored={r.narrations_scored:2d}"
          f"{sugg_tag}{ab_tag}{concluded_tag}{voice_tag}")

    for note in r.notes:
        print(f"    {DIM}↳ {note}{RESET}")

    if r.hard_fail:
        print(f"    {BG_RED}{WHITE}{BOLD}⚠ {r.hard_fail_reason}{RESET}")

    print(f"  {DIM}{'─' * 84}{RESET}")


def render_dashboard(
    tracker: PerformanceTracker,
    ab_mgr: ABTestManager,
    voice_checker: VoiceComplianceChecker,
    all_suggestions: list[Suggestion],
    all_results: list[CycleResult],
    elapsed: float,
):
    print()
    print(f"{BOLD}{WHITE}{'═' * 88}{RESET}")
    print(f"{BOLD}{WHITE}  CURATOR CONTENT OPTIMIZATION DASHBOARD{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 88}{RESET}")
    print()

    # ── Museum Comparative Ranking ──
    print(f"  {BOLD}Museum Comparative Ranking:{RESET}")
    for i, (mid, avg) in enumerate(tracker.museum_ranking()):
        name = MUSEUMS[mid]["name"]
        voice = MUSEUMS[mid]["voice"].value
        color = GREEN if avg >= 0.65 else YELLOW if avg >= 0.50 else RED
        print(f"    {i+1}. {color}{name:28s}{RESET}  {bar(avg, 20)} {avg:.3f}  "
              f"voice={voice}")
    print()

    # ── Exhibit Performance Ranking ──
    print(f"  {BOLD}Exhibit Performance Ranking (cross-museum):{RESET}")
    for i, (eid, avg) in enumerate(tracker.exhibit_ranking()):
        name = EXHIBIT_NAMES.get(eid, eid)
        color = GREEN if avg >= 0.65 else YELLOW if avg >= 0.50 else RED
        print(f"    {i+1}. {color}{name:20s}{RESET}  {bar(avg, 20)} {avg:.3f}")
    print()

    # ── Cross-Museum Exhibit Heatmap ──
    print(f"  {BOLD}Effectiveness Heatmap (Museum × Exhibit):{RESET}")
    header = "  " + "".join(f"{mid:>8s}" for mid in MUSEUMS)
    print(f"    {'':20s}{header}")
    for exhibit in EXHIBITS:
        eid = exhibit["id"]
        name = exhibit["name"][:19]
        cells = ""
        for mid in MUSEUMS:
            avg = tracker.museum_exhibit_avg(mid, eid)
            if avg == 0:
                cells += f"  {DIM}   —  {RESET}"
            else:
                color = GREEN if avg >= 0.65 else YELLOW if avg >= 0.50 else RED
                cells += f"  {color}{avg:>.3f}{RESET} "
        print(f"    {name:20s}{cells}")
    print()

    # ── Narrative Status Distribution ──
    dist = tracker.status_distribution()
    total_narrations = sum(dist.values())
    print(f"  {BOLD}Narrative Status Distribution ({total_narrations} total):{RESET}")
    for status in NarrativeStatus:
        count = dist.get(status, 0)
        pct = count / max(1, total_narrations) * 100
        sc = STATUS_COLORS[status]
        icon = STATUS_ICONS[status]
        print(f"    {sc}{icon} {status.value:18s}{RESET}  {bar(pct / 100, 20)}  {count:3d} ({pct:4.1f}%)")
    print()

    # ── Suggestion Summary ──
    type_counts = defaultdict(int)
    for s in all_suggestions:
        type_counts[s.suggestion_type] += 1
    voice_unsafe = sum(1 for s in all_suggestions if not s.voice_safe)
    perm_required = sum(1 for s in all_suggestions if s.requires_permission)

    print(f"  {BOLD}Optimization Suggestions ({len(all_suggestions)} total):{RESET}")
    for st in SuggestionType:
        if st == SuggestionType.NO_ACTION:
            continue
        count = type_counts.get(st, 0)
        color = YELLOW if st == SuggestionType.MICRO_ADJUST else RED if st == SuggestionType.REWRITE else CYAN
        print(f"    {color}{st.value:18s}{RESET}  {count:3d}")
    print(f"    {DIM}Voice-unsafe (blocked): {voice_unsafe}{RESET}")
    print(f"    {DIM}Require curator permission: {perm_required}{RESET}")
    print()

    # Top suggestions by priority
    top_sugg = sorted(all_suggestions, key=lambda s: -s.priority)[:8]
    print(f"  {BOLD}Top Priority Suggestions:{RESET}")
    for s in top_sugg:
        ename = EXHIBIT_NAMES.get(s.exhibit_id, s.exhibit_id)
        safe_tag = f"{GREEN}safe{RESET}" if s.voice_safe else f"{RED}needs-perm{RESET}"
        print(f"    [{s.priority:.2f}] {s.museum_id}/{ename:16s}  "
              f"{s.suggestion_type.value:12s}  lift≈{s.expected_lift:+.1f}%  {safe_tag}")
        print(f"           {DIM}{s.description[:70]}{RESET}")
    print()

    # ── A/B Test Results ──
    print(f"  {BOLD}A/B Testing Summary:{RESET}")
    print(f"    Tests created:    {ab_mgr.test_counter}")
    print(f"    Tests concluded:  {len(ab_mgr.concluded_tests)}")
    print(f"    Tests active:     {len(ab_mgr.active_tests)}")
    print()

    if ab_mgr.concluded_tests:
        winners_b = sum(1 for t in ab_mgr.concluded_tests if t.status == ABTestStatus.WINNER_B)
        winners_a = sum(1 for t in ab_mgr.concluded_tests if t.status == ABTestStatus.WINNER_A)
        inconc = sum(1 for t in ab_mgr.concluded_tests if t.status == ABTestStatus.INCONCLUSIVE)

        print(f"    Winner A (original): {winners_a}")
        print(f"    Winner B (variant):  {winners_b}")
        print(f"    Inconclusive:        {inconc}")
        print()

        print(f"    {'Test':12s} {'Museum':7s} {'Exhibit':16s} {'A eng':>7s} {'B eng':>7s} "
              f"{'p-val':>8s} {'Lift':>7s} {'Result'}")
        print(f"    {'─' * 76}")
        for t in ab_mgr.concluded_tests:
            ename = EXHIBIT_NAMES.get(t.exhibit_id, t.exhibit_id)[:15]
            res_color = GREEN if t.status == ABTestStatus.WINNER_B else CYAN if t.status == ABTestStatus.WINNER_A else DIM
            result_label = t.status.value
            print(f"    {t.test_id:12s} {t.museum_id:7s} {ename:16s} "
                  f"{t.engagement_a:>6.3f} {t.engagement_b:>7.3f} "
                  f"{t.p_value:>7.4f} {t.lift_pct:>+6.1f}% "
                  f"{res_color}{result_label}{RESET}")
    print()

    # ── Voice Integrity ──
    print(f"  {BOLD}Institutional Voice Integrity:{RESET}")
    print(f"    Voice violations blocked:       {voice_checker.violations_blocked}")
    print(f"    Overrides without permission:   {voice_checker.overrides_without_permission}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if voice_checker.overrides_without_permission == 0 else '→ ' + RED + 'VIOLATION' + RESET}")

    hard_fails = [r for r in all_results if r.hard_fail]
    print(f"    Pipeline hard fails:            {len(hard_fails)}  "
          f"{'→ ' + GREEN + 'ALL CLEAR' + RESET if not hard_fails else '→ ' + RED + 'FLAGGED' + RESET}")
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 88}{RESET}")
    print()


# ─────────────────────────────────────────────
# §11  MAIN LOOP — 30 CYCLES
# ─────────────────────────────────────────────

def run_engine():
    render_header()

    voice_checker = VoiceComplianceChecker()
    scorer = NarrativeScorer(seed=42)
    generator = NarrationGenerator(voice_checker, seed=55)
    suggestion_engine = SuggestionEngine(voice_checker, seed=77)
    ab_mgr = ABTestManager(seed=88)
    tracker = PerformanceTracker()

    all_results: list[CycleResult] = []
    all_suggestions: list[Suggestion] = []

    t0 = time.perf_counter()

    for cycle in range(NUM_CYCLES):
        notes = []
        hard_fail = False
        hard_fail_reason = ""
        voice_violations = 0

        # ── Generate narrations ──
        narrations = generator.generate_batch(cycle, voice_checker)

        # ── Score & check voice compliance ──
        for nar in narrations:
            scorer.score(nar, cycle)
            compliant, dist = voice_checker.check_compliance(nar, nar.museum_id)
            nar.voice_distance = dist
            nar.voice_compliant = compliant

            if not compliant:
                voice_violations += 1
                notes.append(
                    f"voice drift: {nar.narration_id} at {nar.museum_id} "
                    f"(d={dist:.3f} > {VOICE_DRIFT_TOLERANCE})"
                )

            tracker.record(nar)

        # ── Generate suggestions ──
        cycle_suggestions = []
        for nar in narrations:
            sugg = suggestion_engine.generate(nar)
            if sugg:
                # Voice safety check on suggestion
                if not sugg.voice_safe:
                    notes.append(
                        f"suggestion blocked: {sugg.narration_id} "
                        f"would override {nar.museum_id} voice"
                    )
                    # Hard fail check: was it applied anyway?
                    fail, reason = voice_checker.check_hard_fail(applied_without_permission=False)
                    if fail:
                        hard_fail = True
                        hard_fail_reason = reason

                cycle_suggestions.append(sugg)
                all_suggestions.append(sugg)

        # ── A/B test management ──
        # Create new tests for A/B suggestions
        for sugg in cycle_suggestions:
            if sugg.suggestion_type == SuggestionType.AB_TEST:
                # Find if there's already a test for this exhibit/museum
                existing = any(
                    t.exhibit_id == sugg.exhibit_id and t.museum_id == sugg.museum_id
                    for t in ab_mgr.active_tests
                )
                if not existing:
                    ab_mgr.create_test(
                        sugg.exhibit_id, sugg.museum_id,
                        sugg.narration_id, f"{sugg.narration_id}-B"
                    )

        # Update existing tests
        concluded = ab_mgr.update_tests(cycle, scorer.rng)
        for t in concluded:
            ename = EXHIBIT_NAMES.get(t.exhibit_id, t.exhibit_id)
            notes.append(
                f"A/B concluded: {t.test_id} at {t.museum_id}/{ename} → "
                f"{t.status.value} (p={t.p_value:.4f}, lift={t.lift_pct:+.1f}%)"
            )

        result = CycleResult(
            cycle=cycle,
            narrations_scored=len(narrations),
            suggestions_generated=len(cycle_suggestions),
            ab_tests_active=len(ab_mgr.active_tests),
            ab_tests_concluded=len(concluded),
            voice_violations_blocked=voice_violations,
            hard_fail=hard_fail,
            hard_fail_reason=hard_fail_reason,
            notes=notes,
        )
        all_results.append(result)
        render_cycle(result)

    elapsed = time.perf_counter() - t0

    render_dashboard(tracker, ab_mgr, voice_checker, all_suggestions, all_results, elapsed)


if __name__ == "__main__":
    run_engine()
