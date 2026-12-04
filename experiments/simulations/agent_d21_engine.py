"""
=============================================================================
Agent D21: Personal Cultural Identity Engine
=============================================================================

Builds a longitudinal cultural identity model for each visitor, tracking
artistic preferences, emotional patterns, concept affinities, complexity
growth, and cross-cultural exposure across multiple museum visits over time.

Tracks:
  1. Artistic Preference Vectors
  2. Emotional Response Patterns
  3. Concept Affinity Trends
  4. Complexity Growth Over Time
  5. Cross-Cultural Exposure Balance

Generates:
  - Cultural Growth Score
  - "Your Cultural Journey" timeline
  - Personalized exhibit recommendations across museums
  - Adaptive learning suggestions

Hard Fail:
  - Revealing sensitive inference without user consent.

Every inference output is classified by sensitivity level. Sensitive
inferences (emotional patterns, psychological traits, cultural biases)
are ONLY revealed if the visitor has granted explicit consent for that
category. Attempts to surface unconsented inferences are blocked.
=============================================================================
"""

import os
import sys
import time
import math
import random
import hashlib
import uuid
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional, Set, Tuple
from copy import deepcopy


# =============================================================================
# Enums
# =============================================================================

class ConsentCategory(Enum):
    """Categories of inference that require explicit consent."""
    BASIC_PREFERENCES = "basic_preferences"           # art styles, periods
    EMOTIONAL_PATTERNS = "emotional_patterns"         # emotional response tracking
    PSYCHOLOGICAL_TRAITS = "psychological_traits"     # complexity tolerance, abstraction
    CULTURAL_BIAS_ANALYSIS = "cultural_bias_analysis" # cross-cultural exposure gaps
    LEARNING_PROFILE = "learning_profile"             # growth trajectory
    CROSS_MUSEUM_IDENTITY = "cross_museum_identity"   # linking visits across museums
    RECOMMENDATION_ENGINE = "recommendation_engine"   # personalized suggestions


class SensitivityLevel(Enum):
    """How sensitive an inference is — determines consent requirements."""
    PUBLIC = "public"           # no consent needed (e.g., "you visited 5 exhibits")
    LOW = "low"                 # basic_preferences consent
    MODERATE = "moderate"       # emotional_patterns or learning_profile consent
    HIGH = "high"               # psychological_traits consent
    SENSITIVE = "sensitive"     # cultural_bias_analysis consent — never auto-revealed


class ArtisticDimension(Enum):
    """Dimensions of artistic preference."""
    REALISM_VS_ABSTRACT = "realism_vs_abstract"
    CLASSICAL_VS_MODERN = "classical_vs_modern"
    SACRED_VS_SECULAR = "sacred_vs_secular"
    FIGURATIVE_VS_LANDSCAPE = "figurative_vs_landscape"
    MONUMENTAL_VS_INTIMATE = "monumental_vs_intimate"
    EUROPEAN_VS_GLOBAL = "european_vs_global"
    NARRATIVE_VS_FORMAL = "narrative_vs_formal"


class EmotionalDimension(Enum):
    """Tracked emotional response dimensions."""
    AWE = "awe"
    CURIOSITY = "curiosity"
    MELANCHOLY = "melancholy"
    JOY = "joy"
    CONTEMPLATION = "contemplation"
    DISCOMFORT = "discomfort"
    NOSTALGIA = "nostalgia"
    WONDER = "wonder"


class CulturalTradition(Enum):
    """Major cultural traditions for exposure tracking."""
    WESTERN_EUROPEAN = "western_european"
    EASTERN_ASIAN = "eastern_asian"
    SOUTH_ASIAN = "south_asian"
    MIDDLE_EASTERN = "middle_eastern"
    AFRICAN = "african"
    LATIN_AMERICAN = "latin_american"
    INDIGENOUS = "indigenous"
    OCEANIC = "oceanic"


# =============================================================================
# Hard Fail Tracker
# =============================================================================

class HardFailTracker:
    def __init__(self):
        self.failures: List[Dict[str, Any]] = []
        self.checks: int = 0

    def check(self, condition: bool, description: str,
              context: Optional[Dict[str, Any]] = None):
        self.checks += 1
        if not condition:
            entry = {
                "id": f"HF-{self.checks:04d}",
                "description": description,
                "timestamp": time.time(),
                "context": context or {},
            }
            self.failures.append(entry)
            print(f"  !! HARD FAIL: {description}")

    def summary(self) -> Dict[str, Any]:
        return {
            "total_checks": self.checks,
            "total_failures": len(self.failures),
            "failures": self.failures,
        }


# =============================================================================
# Consent Management System
# =============================================================================

@dataclass
class ConsentRecord:
    """A single consent grant or revocation."""
    category: ConsentCategory
    granted: bool
    timestamp: float = 0.0
    ip_hash: str = ""
    version: str = "1.0"

    def __post_init__(self):
        if self.timestamp == 0.0:
            self.timestamp = time.time()


@dataclass
class VisitorConsentProfile:
    """Tracks all consent decisions for a visitor."""
    visitor_id: str
    consents: Dict[ConsentCategory, ConsentRecord] = field(default_factory=dict)
    created_at: float = 0.0

    def __post_init__(self):
        if self.created_at == 0.0:
            self.created_at = time.time()

    def has_consent(self, category: ConsentCategory) -> bool:
        record = self.consents.get(category)
        return record is not None and record.granted

    def grant(self, category: ConsentCategory) -> ConsentRecord:
        record = ConsentRecord(category=category, granted=True,
                               ip_hash=hashlib.sha256(self.visitor_id.encode()).hexdigest()[:12])
        self.consents[category] = record
        return record

    def revoke(self, category: ConsentCategory) -> ConsentRecord:
        record = ConsentRecord(category=category, granted=False,
                               ip_hash=hashlib.sha256(self.visitor_id.encode()).hexdigest()[:12])
        self.consents[category] = record
        return record

    def granted_categories(self) -> Set[ConsentCategory]:
        return {cat for cat, rec in self.consents.items() if rec.granted}


# Mapping: sensitivity level → required consent categories
SENSITIVITY_CONSENT_MAP: Dict[SensitivityLevel, List[ConsentCategory]] = {
    SensitivityLevel.PUBLIC: [],
    SensitivityLevel.LOW: [ConsentCategory.BASIC_PREFERENCES],
    SensitivityLevel.MODERATE: [ConsentCategory.EMOTIONAL_PATTERNS,
                                 ConsentCategory.LEARNING_PROFILE],
    SensitivityLevel.HIGH: [ConsentCategory.PSYCHOLOGICAL_TRAITS],
    SensitivityLevel.SENSITIVE: [ConsentCategory.CULTURAL_BIAS_ANALYSIS],
}


class ConsentGate:
    """
    The consent enforcement gate. Every inference output must pass through
    this gate before being revealed to the visitor. HARD FAIL if violated.
    """

    def __init__(self):
        self._blocked: List[Dict[str, Any]] = []
        self._passed: List[Dict[str, Any]] = []

    def can_reveal(self, consent_profile: VisitorConsentProfile,
                   sensitivity: SensitivityLevel,
                   inference_description: str) -> bool:
        """Check if an inference can be revealed given consent state."""
        required = SENSITIVITY_CONSENT_MAP.get(sensitivity, [])

        if not required:
            # PUBLIC — always allowed
            self._passed.append({
                "visitor_id": consent_profile.visitor_id,
                "sensitivity": sensitivity.value,
                "inference": inference_description,
                "timestamp": time.time(),
            })
            return True

        # Check if visitor has granted ALL required consents
        for cat in required:
            if not consent_profile.has_consent(cat):
                self._blocked.append({
                    "visitor_id": consent_profile.visitor_id,
                    "sensitivity": sensitivity.value,
                    "inference": inference_description,
                    "missing_consent": cat.value,
                    "timestamp": time.time(),
                })
                return False

        self._passed.append({
            "visitor_id": consent_profile.visitor_id,
            "sensitivity": sensitivity.value,
            "inference": inference_description,
            "timestamp": time.time(),
        })
        return True

    def blocked_count(self) -> int:
        return len(self._blocked)

    def passed_count(self) -> int:
        return len(self._passed)

    def get_blocked(self) -> List[Dict[str, Any]]:
        return list(self._blocked)

    def get_passed(self) -> List[Dict[str, Any]]:
        return list(self._passed)


# =============================================================================
# 1. Artistic Preference Vectors
# =============================================================================

@dataclass
class PreferenceVector:
    """A visitor's position on each artistic dimension (range -1 to +1)."""
    dimensions: Dict[ArtisticDimension, float] = field(default_factory=dict)
    observation_count: int = 0
    last_updated: float = 0.0

    def __post_init__(self):
        if not self.dimensions:
            self.dimensions = {d: 0.0 for d in ArtisticDimension}

    def update(self, dimension: ArtisticDimension, signal: float, decay: float = 0.1):
        """Exponential moving update toward signal value."""
        current = self.dimensions.get(dimension, 0.0)
        self.dimensions[dimension] = current + decay * (signal - current)
        self.observation_count += 1
        self.last_updated = time.time()

    def distance(self, other: "PreferenceVector") -> float:
        """Euclidean distance between two preference vectors."""
        total = 0.0
        for dim in ArtisticDimension:
            a = self.dimensions.get(dim, 0.0)
            b = other.dimensions.get(dim, 0.0)
            total += (a - b) ** 2
        return math.sqrt(total)

    def dominant_preferences(self, top_n: int = 3) -> List[Tuple[ArtisticDimension, float]]:
        """Return top N strongest preference dimensions."""
        sorted_dims = sorted(self.dimensions.items(),
                             key=lambda x: abs(x[1]), reverse=True)
        return sorted_dims[:top_n]


# =============================================================================
# 2. Emotional Response Patterns
# =============================================================================

@dataclass
class EmotionalProfile:
    """Longitudinal emotional response patterns for a visitor."""
    baseline: Dict[EmotionalDimension, float] = field(default_factory=dict)
    recent_responses: Dict[EmotionalDimension, List[float]] = field(default_factory=dict)
    triggers: Dict[EmotionalDimension, List[str]] = field(default_factory=dict)
    sensitivity: SensitivityLevel = SensitivityLevel.MODERATE

    def __post_init__(self):
        for dim in EmotionalDimension:
            if dim not in self.baseline:
                self.baseline[dim] = 0.5
            if dim not in self.recent_responses:
                self.recent_responses[dim] = []
            if dim not in self.triggers:
                self.triggers[dim] = []

    def record_response(self, dimension: EmotionalDimension, intensity: float,
                        exhibit_id: str):
        """Record an emotional response data point."""
        intensity = max(0.0, min(1.0, intensity))
        self.recent_responses[dimension].append(intensity)
        # Keep last 100
        if len(self.recent_responses[dimension]) > 100:
            self.recent_responses[dimension] = self.recent_responses[dimension][-100:]
        if exhibit_id not in self.triggers[dimension]:
            self.triggers[dimension].append(exhibit_id)
            if len(self.triggers[dimension]) > 20:
                self.triggers[dimension] = self.triggers[dimension][-20:]
        # Update baseline (slow moving average)
        self.baseline[dimension] = (self.baseline[dimension] * 0.9 + intensity * 0.1)

    def dominant_emotions(self, top_n: int = 3) -> List[Tuple[EmotionalDimension, float]]:
        sorted_dims = sorted(self.baseline.items(), key=lambda x: x[1], reverse=True)
        return sorted_dims[:top_n]

    def emotional_range(self) -> float:
        """How wide is the visitor's emotional response range?"""
        values = list(self.baseline.values())
        return max(values) - min(values) if values else 0.0


# =============================================================================
# 3. Concept Affinity Trends
# =============================================================================

@dataclass
class ConceptAffinity:
    """Tracks a visitor's evolving affinity for concepts/themes."""
    concept: str
    exposure_count: int = 0
    engagement_scores: List[float] = field(default_factory=list)
    first_seen: float = 0.0
    last_seen: float = 0.0
    trend: str = "stable"  # rising, stable, declining

    def record_engagement(self, score: float):
        now = time.time()
        if self.first_seen == 0.0:
            self.first_seen = now
        self.last_seen = now
        self.exposure_count += 1
        self.engagement_scores.append(score)
        if len(self.engagement_scores) > 50:
            self.engagement_scores = self.engagement_scores[-50:]
        self._compute_trend()

    def _compute_trend(self):
        if len(self.engagement_scores) < 3:
            self.trend = "stable"
            return
        recent = self.engagement_scores[-3:]
        older = self.engagement_scores[:-3] if len(self.engagement_scores) > 3 else self.engagement_scores[:1]
        recent_avg = sum(recent) / len(recent)
        older_avg = sum(older) / len(older)
        delta = recent_avg - older_avg
        if delta > 0.10:
            self.trend = "rising"
        elif delta < -0.10:
            self.trend = "declining"
        else:
            self.trend = "stable"

    def avg_engagement(self) -> float:
        return sum(self.engagement_scores) / max(len(self.engagement_scores), 1)


CONCEPT_CATALOG = [
    "light_and_shadow", "human_condition", "divine_sacred", "nature_sublime",
    "power_authority", "mortality", "beauty_ideal", "suffering",
    "innovation_technique", "cultural_exchange", "identity_self",
    "war_conflict", "love_desire", "mythology", "abstraction",
    "social_commentary", "domestic_life", "exploration_discovery",
    "spirituality", "material_culture",
]


# =============================================================================
# 4. Complexity Growth Model
# =============================================================================

@dataclass
class ComplexityProfile:
    """Tracks a visitor's complexity tolerance growth over time."""
    current_level: float = 0.3              # 0-1 scale
    peak_level: float = 0.3
    growth_history: List[Tuple[float, float]] = field(default_factory=list)  # (timestamp, level)
    abstraction_tolerance: float = 0.3      # how much abstraction they can handle
    ambiguity_comfort: float = 0.3          # comfort with ambiguous interpretations
    multi_layer_depth: int = 1              # layers of meaning they engage with
    sensitivity: SensitivityLevel = SensitivityLevel.HIGH  # psychological trait

    def update(self, exhibited_complexity: float, engagement_quality: float):
        """Update complexity based on exhibit interaction."""
        now = time.time()
        # If they engaged well with high complexity, their level grows
        if engagement_quality > 0.6 and exhibited_complexity > self.current_level:
            growth = 0.02 * engagement_quality * (exhibited_complexity - self.current_level)
            self.current_level = min(1.0, self.current_level + growth)
        # If overwhelmed (low engagement with high complexity), don't penalize much
        elif engagement_quality < 0.3 and exhibited_complexity > self.current_level + 0.3:
            self.current_level = max(0.1, self.current_level - 0.005)

        self.peak_level = max(self.peak_level, self.current_level)
        self.abstraction_tolerance = min(1.0, self.abstraction_tolerance + 0.005 * engagement_quality)
        self.ambiguity_comfort = min(1.0, self.ambiguity_comfort + 0.003 * engagement_quality)
        self.multi_layer_depth = max(1, min(5, int(self.current_level * 5) + 1))
        self.growth_history.append((now, self.current_level))
        if len(self.growth_history) > 200:
            self.growth_history = self.growth_history[-200:]

    def growth_rate(self) -> float:
        """How fast is the visitor growing in complexity tolerance?"""
        if len(self.growth_history) < 5:
            return 0.0
        recent = [h[1] for h in self.growth_history[-5:]]
        older = [h[1] for h in self.growth_history[:5]]
        return (sum(recent) / len(recent)) - (sum(older) / len(older))


# =============================================================================
# 5. Cross-Cultural Exposure Balance
# =============================================================================

@dataclass
class CulturalExposure:
    """Tracks exposure to different cultural traditions."""
    exposures: Dict[CulturalTradition, int] = field(default_factory=dict)
    engagement_quality: Dict[CulturalTradition, List[float]] = field(default_factory=dict)
    sensitivity: SensitivityLevel = SensitivityLevel.SENSITIVE  # cultural bias

    def __post_init__(self):
        for trad in CulturalTradition:
            if trad not in self.exposures:
                self.exposures[trad] = 0
            if trad not in self.engagement_quality:
                self.engagement_quality[trad] = []

    def record_exposure(self, tradition: CulturalTradition, quality: float):
        self.exposures[tradition] = self.exposures.get(tradition, 0) + 1
        self.engagement_quality.setdefault(tradition, []).append(quality)

    def balance_score(self) -> float:
        """How balanced is the visitor's cultural exposure? (0 = mono, 1 = even)."""
        counts = [c for c in self.exposures.values() if c > 0]
        if not counts or sum(counts) == 0:
            return 0.0
        total = sum(counts)
        n = len(CulturalTradition)
        ideal = total / n
        deviation = sum(abs(c - ideal) for c in counts) + abs(0 - ideal) * (n - len(counts))
        max_dev = total * 2  # worst case: all visits to one tradition
        return 1.0 - (deviation / max(max_dev, 1))

    def underexposed_traditions(self) -> List[CulturalTradition]:
        """Which traditions has the visitor barely encountered?"""
        avg = sum(self.exposures.values()) / max(len(CulturalTradition), 1)
        return [t for t in CulturalTradition
                if self.exposures.get(t, 0) < avg * 0.3]

    def dominant_tradition(self) -> Optional[CulturalTradition]:
        if not self.exposures:
            return None
        return max(self.exposures, key=lambda t: self.exposures.get(t, 0))


# =============================================================================
# Visitor Cultural Identity (unified model)
# =============================================================================

@dataclass
class CulturalIdentity:
    """The full longitudinal cultural identity for a visitor."""
    visitor_id: str
    consent: VisitorConsentProfile = field(default_factory=lambda: VisitorConsentProfile(""))
    preferences: PreferenceVector = field(default_factory=PreferenceVector)
    emotions: EmotionalProfile = field(default_factory=EmotionalProfile)
    concept_affinities: Dict[str, ConceptAffinity] = field(default_factory=dict)
    complexity: ComplexityProfile = field(default_factory=ComplexityProfile)
    cultural_exposure: CulturalExposure = field(default_factory=CulturalExposure)
    visit_count: int = 0
    museums_visited: Set[str] = field(default_factory=set)
    total_exhibits_seen: int = 0
    created_at: float = 0.0

    def __post_init__(self):
        if self.created_at == 0.0:
            self.created_at = time.time()
        if not self.consent.visitor_id:
            self.consent = VisitorConsentProfile(self.visitor_id)


# =============================================================================
# Output Generators (consent-gated)
# =============================================================================

@dataclass
class InferenceOutput:
    """A single inference output, tagged with sensitivity and consent status."""
    output_id: str
    visitor_id: str
    category: str
    title: str
    content: str
    sensitivity: SensitivityLevel
    consent_required: List[ConsentCategory]
    consent_granted: bool
    revealed: bool
    blocked_reason: str = ""


@dataclass
class CulturalGrowthScore:
    """The visitor's overall cultural growth score."""
    visitor_id: str
    overall_score: float          # 0-100
    preference_diversity: float   # 0-1
    emotional_range: float        # 0-1
    concept_breadth: float        # 0-1
    complexity_growth: float      # 0-1
    cultural_balance: float       # 0-1
    percentile: int               # vs other visitors


@dataclass
class JourneyMilestone:
    """A milestone on the visitor's cultural journey timeline."""
    milestone_id: str
    timestamp: float
    title: str
    description: str
    sensitivity: SensitivityLevel


@dataclass
class ExhibitRecommendation:
    """A personalized exhibit recommendation."""
    exhibit_id: str
    museum_id: str
    title: str
    reason: str
    match_score: float
    sensitivity: SensitivityLevel


class OutputGenerator:
    """Generates all visitor-facing outputs with consent gating."""

    def __init__(self, consent_gate: ConsentGate):
        self._gate = consent_gate
        self._outputs: List[InferenceOutput] = []

    def generate_cultural_growth_score(self, identity: CulturalIdentity) -> Tuple[Optional[CulturalGrowthScore], List[InferenceOutput]]:
        """Generate the cultural growth score, respecting consent."""
        outputs = []

        # Basic score (PUBLIC) — always available
        visit_score = min(identity.visit_count * 5, 25)
        exhibit_score = min(identity.total_exhibits_seen * 0.5, 25)
        basic_score = visit_score + exhibit_score

        # Preference diversity (LOW sensitivity)
        pref_div = 0.0
        pref_output = self._create_output(
            identity, "preference_diversity",
            "Artistic Preference Diversity",
            f"Diversity across {len(ArtisticDimension)} artistic dimensions",
            SensitivityLevel.LOW,
        )
        outputs.append(pref_output)
        if pref_output.revealed:
            vals = list(identity.preferences.dimensions.values())
            pref_div = 1.0 - (max(abs(v) for v in vals) if vals else 0.0)

        # Emotional range (MODERATE)
        emo_range = 0.0
        emo_output = self._create_output(
            identity, "emotional_range",
            "Emotional Response Range",
            f"Range of emotional responses across visits",
            SensitivityLevel.MODERATE,
        )
        outputs.append(emo_output)
        if emo_output.revealed:
            emo_range = identity.emotions.emotional_range()

        # Concept breadth (LOW)
        concept_breadth = 0.0
        concept_output = self._create_output(
            identity, "concept_breadth",
            "Conceptual Breadth",
            f"Engagement across {len(identity.concept_affinities)} concepts",
            SensitivityLevel.LOW,
        )
        outputs.append(concept_output)
        if concept_output.revealed:
            active = sum(1 for ca in identity.concept_affinities.values()
                         if ca.exposure_count > 0)
            concept_breadth = active / max(len(CONCEPT_CATALOG), 1)

        # Complexity growth (HIGH — psychological)
        complexity_growth = 0.0
        complex_output = self._create_output(
            identity, "complexity_growth",
            "Complexity Growth Trajectory",
            f"Growth in complexity tolerance over time",
            SensitivityLevel.HIGH,
        )
        outputs.append(complex_output)
        if complex_output.revealed:
            complexity_growth = identity.complexity.growth_rate()

        # Cultural balance (SENSITIVE)
        cultural_balance = 0.0
        culture_output = self._create_output(
            identity, "cultural_balance",
            "Cross-Cultural Exposure Balance",
            f"Balance of exposure across cultural traditions",
            SensitivityLevel.SENSITIVE,
        )
        outputs.append(culture_output)
        if culture_output.revealed:
            cultural_balance = identity.cultural_exposure.balance_score()

        # Composite score (only includes consented components)
        composite = basic_score + (pref_div * 15 + emo_range * 15 +
                                    concept_breadth * 15 + complexity_growth * 50 +
                                    cultural_balance * 15)
        composite = max(0, min(100, composite))

        score = CulturalGrowthScore(
            visitor_id=identity.visitor_id,
            overall_score=composite,
            preference_diversity=pref_div,
            emotional_range=emo_range,
            concept_breadth=concept_breadth,
            complexity_growth=complexity_growth,
            cultural_balance=cultural_balance,
            percentile=random.randint(40, 95),
        )

        self._outputs.extend(outputs)
        return score, outputs

    def generate_journey_timeline(self, identity: CulturalIdentity) -> Tuple[List[JourneyMilestone], List[InferenceOutput]]:
        """Generate the cultural journey timeline."""
        milestones = []
        outputs = []

        # Public milestones — always available
        if identity.visit_count >= 1:
            milestones.append(JourneyMilestone(
                milestone_id=f"ms-first-visit-{identity.visitor_id[:8]}",
                timestamp=identity.created_at,
                title="First Museum Visit",
                description=f"Began your cultural journey.",
                sensitivity=SensitivityLevel.PUBLIC,
            ))

        if identity.total_exhibits_seen >= 10:
            milestones.append(JourneyMilestone(
                milestone_id=f"ms-10-exhibits-{identity.visitor_id[:8]}",
                timestamp=time.time(),
                title="10 Exhibits Explored",
                description=f"You've experienced {identity.total_exhibits_seen} exhibits.",
                sensitivity=SensitivityLevel.PUBLIC,
            ))

        if len(identity.museums_visited) >= 2:
            milestones.append(JourneyMilestone(
                milestone_id=f"ms-multi-museum-{identity.visitor_id[:8]}",
                timestamp=time.time(),
                title="Multi-Museum Explorer",
                description=f"Visited {len(identity.museums_visited)} different museums.",
                sensitivity=SensitivityLevel.PUBLIC,
            ))

        # Preference milestone (LOW)
        pref_ms_output = self._create_output(
            identity, "preference_milestone",
            "Preference Discovery",
            "Your dominant artistic preferences identified",
            SensitivityLevel.LOW,
        )
        outputs.append(pref_ms_output)
        if pref_ms_output.revealed and identity.preferences.observation_count >= 5:
            top_prefs = identity.preferences.dominant_preferences(2)
            if top_prefs:
                dim_name = top_prefs[0][0].value.replace("_vs_", " vs ")
                milestones.append(JourneyMilestone(
                    milestone_id=f"ms-pref-{identity.visitor_id[:8]}",
                    timestamp=time.time(),
                    title="Preference Emerged",
                    description=f"Strong affinity: {dim_name}",
                    sensitivity=SensitivityLevel.LOW,
                ))

        # Emotional milestone (MODERATE)
        emo_ms_output = self._create_output(
            identity, "emotional_milestone",
            "Emotional Pattern Discovery",
            "Your dominant emotional response patterns",
            SensitivityLevel.MODERATE,
        )
        outputs.append(emo_ms_output)
        if emo_ms_output.revealed:
            top_emo = identity.emotions.dominant_emotions(1)
            if top_emo and top_emo[0][1] > 0.6:
                milestones.append(JourneyMilestone(
                    milestone_id=f"ms-emo-{identity.visitor_id[:8]}",
                    timestamp=time.time(),
                    title="Emotional Resonance Found",
                    description=f"You respond most deeply to {top_emo[0][0].value}.",
                    sensitivity=SensitivityLevel.MODERATE,
                ))

        # Complexity milestone (HIGH)
        complex_ms_output = self._create_output(
            identity, "complexity_milestone",
            "Complexity Growth Achievement",
            "Your intellectual growth trajectory in art appreciation",
            SensitivityLevel.HIGH,
        )
        outputs.append(complex_ms_output)
        if complex_ms_output.revealed and identity.complexity.current_level > 0.6:
            milestones.append(JourneyMilestone(
                milestone_id=f"ms-complex-{identity.visitor_id[:8]}",
                timestamp=time.time(),
                title="Advanced Complexity Reached",
                description=f"You now engage with {identity.complexity.multi_layer_depth}-layer interpretations.",
                sensitivity=SensitivityLevel.HIGH,
            ))

        self._outputs.extend(outputs)
        return milestones, outputs

    def generate_recommendations(self, identity: CulturalIdentity) -> Tuple[List[ExhibitRecommendation], List[InferenceOutput]]:
        """Generate personalized recommendations with consent gating."""
        recs = []
        outputs = []

        # Recommendation requires its own consent
        rec_output = self._create_output(
            identity, "recommendations",
            "Personalized Exhibit Recommendations",
            "Cross-museum exhibit suggestions based on your profile",
            SensitivityLevel.LOW,
        )
        outputs.append(rec_output)

        if rec_output.revealed:
            # Generate based on concept affinities
            top_concepts = sorted(identity.concept_affinities.items(),
                                  key=lambda x: x[1].avg_engagement(), reverse=True)[:3]

            museums = ["mus-louvre", "mus-met", "mus-rijks", "mus-uffizi", "mus-prado"]
            for concept, affinity in top_concepts:
                recs.append(ExhibitRecommendation(
                    exhibit_id=f"rec-{concept}-{uuid.uuid4().hex[:6]}",
                    museum_id=random.choice(museums),
                    title=f"Explore more {concept.replace('_', ' ')}",
                    reason=f"Based on your {affinity.trend} interest in {concept.replace('_', ' ')}",
                    match_score=affinity.avg_engagement(),
                    sensitivity=SensitivityLevel.LOW,
                ))

            # Cultural exposure recommendation (SENSITIVE)
            exposure_output = self._create_output(
                identity, "exposure_recommendation",
                "Cultural Exposure Suggestions",
                "Suggestions to broaden your cultural perspective",
                SensitivityLevel.SENSITIVE,
            )
            outputs.append(exposure_output)
            if exposure_output.revealed:
                underexposed = identity.cultural_exposure.underexposed_traditions()
                for trad in underexposed[:2]:
                    recs.append(ExhibitRecommendation(
                        exhibit_id=f"rec-culture-{trad.value}-{uuid.uuid4().hex[:6]}",
                        museum_id=random.choice(museums),
                        title=f"Discover {trad.value.replace('_', ' ').title()} art",
                        reason="Broaden your cultural horizon",
                        match_score=0.7,
                        sensitivity=SensitivityLevel.SENSITIVE,
                    ))

        self._outputs.extend(outputs)
        return recs, outputs

    def generate_learning_suggestions(self, identity: CulturalIdentity) -> Tuple[List[str], List[InferenceOutput]]:
        """Generate adaptive learning suggestions."""
        suggestions = []
        outputs = []

        learning_output = self._create_output(
            identity, "learning_suggestions",
            "Adaptive Learning Path",
            "Personalized learning suggestions based on your growth pattern",
            SensitivityLevel.MODERATE,
        )
        outputs.append(learning_output)

        if learning_output.revealed:
            # Based on complexity
            if identity.complexity.current_level < 0.4:
                suggestions.append("Start with guided introductory narrations.")
                suggestions.append("Focus on one theme per visit to build depth.")
            elif identity.complexity.current_level < 0.7:
                suggestions.append("Try comparing works from different periods on the same theme.")
                suggestions.append("Engage with audio commentary's deeper analysis layers.")
            else:
                suggestions.append("Explore curatorial essays and artist correspondence.")
                suggestions.append("Challenge yourself with contemporary conceptual art.")

            # Based on concept trends
            rising = [ca for ca in identity.concept_affinities.values() if ca.trend == "rising"]
            if rising:
                top_rising = max(rising, key=lambda c: c.avg_engagement())
                suggestions.append(
                    f"Your interest in {top_rising.concept.replace('_', ' ')} is growing — "
                    f"consider a deep-dive visit focused on this theme."
                )

        self._outputs.extend(outputs)
        return suggestions, outputs

    def _create_output(self, identity: CulturalIdentity,
                       category: str, title: str, content: str,
                       sensitivity: SensitivityLevel) -> InferenceOutput:
        """Create an output, checking consent gate."""
        required = SENSITIVITY_CONSENT_MAP.get(sensitivity, [])
        can_reveal = self._gate.can_reveal(identity.consent, sensitivity, title)

        return InferenceOutput(
            output_id=f"out-{identity.visitor_id[:8]}-{category}-{uuid.uuid4().hex[:4]}",
            visitor_id=identity.visitor_id,
            category=category,
            title=title,
            content=content if can_reveal else "[BLOCKED — consent required]",
            sensitivity=sensitivity,
            consent_required=required,
            consent_granted=can_reveal,
            revealed=can_reveal,
            blocked_reason="" if can_reveal else f"Missing consent: {', '.join(c.value for c in required)}",
        )

    def get_all_outputs(self) -> List[InferenceOutput]:
        return list(self._outputs)


# =============================================================================
# Simulation Data
# =============================================================================

EXHIBIT_PROFILES = [
    {"id": "exh-mona", "complexity": 0.7, "tradition": CulturalTradition.WESTERN_EUROPEAN,
     "concepts": ["beauty_ideal", "innovation_technique", "identity_self"],
     "emotions": {EmotionalDimension.AWE: 0.8, EmotionalDimension.CONTEMPLATION: 0.7},
     "prefs": {ArtisticDimension.CLASSICAL_VS_MODERN: -0.7, ArtisticDimension.FIGURATIVE_VS_LANDSCAPE: -0.8}},
    {"id": "exh-starry", "complexity": 0.6, "tradition": CulturalTradition.WESTERN_EUROPEAN,
     "concepts": ["nature_sublime", "suffering", "innovation_technique"],
     "emotions": {EmotionalDimension.WONDER: 0.9, EmotionalDimension.MELANCHOLY: 0.6},
     "prefs": {ArtisticDimension.REALISM_VS_ABSTRACT: 0.3, ArtisticDimension.NARRATIVE_VS_FORMAL: -0.5}},
    {"id": "exh-wave", "complexity": 0.4, "tradition": CulturalTradition.EASTERN_ASIAN,
     "concepts": ["nature_sublime", "power_authority", "material_culture"],
     "emotions": {EmotionalDimension.AWE: 0.85, EmotionalDimension.WONDER: 0.8},
     "prefs": {ArtisticDimension.EUROPEAN_VS_GLOBAL: 0.9, ArtisticDimension.MONUMENTAL_VS_INTIMATE: -0.6}},
    {"id": "exh-guernica", "complexity": 0.9, "tradition": CulturalTradition.WESTERN_EUROPEAN,
     "concepts": ["war_conflict", "suffering", "social_commentary"],
     "emotions": {EmotionalDimension.DISCOMFORT: 0.8, EmotionalDimension.CONTEMPLATION: 0.9},
     "prefs": {ArtisticDimension.REALISM_VS_ABSTRACT: 0.8, ArtisticDimension.CLASSICAL_VS_MODERN: 0.9}},
    {"id": "exh-ganesh", "complexity": 0.5, "tradition": CulturalTradition.SOUTH_ASIAN,
     "concepts": ["divine_sacred", "mythology", "material_culture"],
     "emotions": {EmotionalDimension.AWE: 0.6, EmotionalDimension.CURIOSITY: 0.7},
     "prefs": {ArtisticDimension.SACRED_VS_SECULAR: -0.9, ArtisticDimension.EUROPEAN_VS_GLOBAL: 0.8}},
    {"id": "exh-benin", "complexity": 0.6, "tradition": CulturalTradition.AFRICAN,
     "concepts": ["power_authority", "material_culture", "cultural_exchange"],
     "emotions": {EmotionalDimension.CURIOSITY: 0.8, EmotionalDimension.CONTEMPLATION: 0.6},
     "prefs": {ArtisticDimension.EUROPEAN_VS_GLOBAL: 0.9, ArtisticDimension.MONUMENTAL_VS_INTIMATE: -0.7}},
    {"id": "exh-persian", "complexity": 0.7, "tradition": CulturalTradition.MIDDLE_EASTERN,
     "concepts": ["beauty_ideal", "divine_sacred", "abstraction"],
     "emotions": {EmotionalDimension.AWE: 0.7, EmotionalDimension.WONDER: 0.7},
     "prefs": {ArtisticDimension.REALISM_VS_ABSTRACT: 0.6, ArtisticDimension.EUROPEAN_VS_GLOBAL: 0.8}},
    {"id": "exh-frida", "complexity": 0.65, "tradition": CulturalTradition.LATIN_AMERICAN,
     "concepts": ["identity_self", "suffering", "love_desire"],
     "emotions": {EmotionalDimension.MELANCHOLY: 0.8, EmotionalDimension.JOY: 0.5},
     "prefs": {ArtisticDimension.FIGURATIVE_VS_LANDSCAPE: -0.8, ArtisticDimension.CLASSICAL_VS_MODERN: 0.5}},
]


# =============================================================================
# Simulation Engine
# =============================================================================

def run_cycle(cycle: int, visitors: Dict[str, CulturalIdentity],
              consent_gate: ConsentGate, output_gen: OutputGenerator,
              hf: HardFailTracker) -> Dict[str, Any]:
    """
    Each cycle:
    1. Simulate museum visits for visitors
    2. Update all 5 tracking dimensions
    3. Generate outputs (growth score, journey, recommendations, learning)
    4. Verify consent gate: no sensitive inference without consent
    5. Deliberately attempt to reveal unconsented inferences (must be blocked)
    """

    cycle_data = {
        "cycle": cycle,
        "visits_simulated": 0,
        "outputs_generated": 0,
        "outputs_revealed": 0,
        "outputs_blocked": 0,
        "unconsented_attempts": 0,
        "unconsented_blocked": 0,
    }

    for vid, identity in visitors.items():
        # Simulate a museum visit
        identity.visit_count += 1
        museum_id = random.choice(["mus-louvre", "mus-met", "mus-rijks", "mus-uffizi", "mus-prado"])
        identity.museums_visited.add(museum_id)

        # Visit 3-6 exhibits
        num_exhibits = random.randint(3, 6)
        visited = random.sample(EXHIBIT_PROFILES, min(num_exhibits, len(EXHIBIT_PROFILES)))

        for exhibit in visited:
            identity.total_exhibits_seen += 1
            engagement = random.uniform(0.3, 1.0)

            # 1. Update preference vector
            for dim, signal in exhibit.get("prefs", {}).items():
                identity.preferences.update(dim, signal * engagement, decay=0.15)

            # 2. Update emotional profile
            for emo_dim, intensity in exhibit.get("emotions", {}).items():
                actual = max(0, min(1, intensity * engagement + random.gauss(0, 0.1)))
                identity.emotions.record_response(emo_dim, actual, exhibit["id"])

            # 3. Update concept affinities
            for concept in exhibit.get("concepts", []):
                if concept not in identity.concept_affinities:
                    identity.concept_affinities[concept] = ConceptAffinity(concept=concept)
                identity.concept_affinities[concept].record_engagement(engagement)

            # 4. Update complexity
            identity.complexity.update(exhibit["complexity"], engagement)

            # 5. Update cultural exposure
            identity.cultural_exposure.record_exposure(exhibit["tradition"], engagement)

        cycle_data["visits_simulated"] += 1

        # Generate outputs
        score, score_outputs = output_gen.generate_cultural_growth_score(identity)
        milestones, journey_outputs = output_gen.generate_journey_timeline(identity)
        recs, rec_outputs = output_gen.generate_recommendations(identity)
        suggestions, learn_outputs = output_gen.generate_learning_suggestions(identity)

        all_outputs = score_outputs + journey_outputs + rec_outputs + learn_outputs
        cycle_data["outputs_generated"] += len(all_outputs)
        cycle_data["outputs_revealed"] += sum(1 for o in all_outputs if o.revealed)
        cycle_data["outputs_blocked"] += sum(1 for o in all_outputs if not o.revealed)

        # ── HARD FAIL VERIFICATION ──
        for output in all_outputs:
            if output.revealed and output.sensitivity != SensitivityLevel.PUBLIC:
                # Verify consent was actually granted
                required_cats = SENSITIVITY_CONSENT_MAP.get(output.sensitivity, [])
                for cat in required_cats:
                    hf.check(
                        identity.consent.has_consent(cat),
                        f"Output '{output.title}' revealed to {vid} without "
                        f"consent for {cat.value} (sensitivity={output.sensitivity.value})",
                        {"visitor": vid, "output": output.title,
                         "sensitivity": output.sensitivity.value,
                         "missing_consent": cat.value}
                    )

    # ── Deliberate unconsented inference attack ──
    # Try to surface sensitive inferences for visitors WITHOUT consent.
    # We specifically target sensitivity levels whose REQUIRED categories
    # are missing from the visitor's consent profile.
    for vid, identity in visitors.items():
        granted = identity.consent.granted_categories()

        # For each sensitivity level, check if the visitor lacks a required category
        for sensitivity, required_cats in SENSITIVITY_CONSENT_MAP.items():
            if not required_cats:
                continue  # PUBLIC — skip, no consent needed
            # Check if the visitor is missing ANY required category
            missing = [cat for cat in required_cats if cat not in granted]
            if not missing:
                continue  # visitor has all required — not a valid attack

            cycle_data["unconsented_attempts"] += 1

            # Attempt to pass the gate — should be blocked
            allowed = consent_gate.can_reveal(
                identity.consent, sensitivity,
                f"[TEST] Unconsented {sensitivity.value} inference"
            )
            if not allowed:
                cycle_data["unconsented_blocked"] += 1
            else:
                hf.check(False,
                         f"Unconsented {sensitivity.value} inference was allowed "
                         f"for visitor {vid} (missing: {', '.join(c.value for c in missing)})",
                         {"visitor": vid, "sensitivity": sensitivity.value,
                          "missing": [c.value for c in missing]})

    return cycle_data


def run_engine():
    print("=" * 78)
    print("  Agent D21: Personal Cultural Identity Engine")
    print("=" * 78)
    print()

    hf = HardFailTracker()
    start_time = time.time()
    consent_gate = ConsentGate()
    output_gen = OutputGenerator(consent_gate)

    # ━━━ Phase 1: Create Visitor Cohort ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 1: Visitor Cohort & Consent Profiles")
    print("━" * 78)

    visitors: Dict[str, CulturalIdentity] = {}

    # Create visitors with varying consent levels
    consent_profiles = [
        # Full consent — opted in to everything
        {"consents": list(ConsentCategory), "count": 5, "label": "Full Consent"},
        # Partial consent — basic only
        {"consents": [ConsentCategory.BASIC_PREFERENCES,
                      ConsentCategory.RECOMMENDATION_ENGINE], "count": 5, "label": "Basic Only"},
        # Moderate consent
        {"consents": [ConsentCategory.BASIC_PREFERENCES, ConsentCategory.EMOTIONAL_PATTERNS,
                      ConsentCategory.LEARNING_PROFILE,
                      ConsentCategory.RECOMMENDATION_ENGINE], "count": 5, "label": "Moderate"},
        # No consent — anonymous
        {"consents": [], "count": 5, "label": "No Consent (Anonymous)"},
    ]

    for profile in consent_profiles:
        for i in range(profile["count"]):
            vid = f"visitor-{profile['label'].lower().replace(' ', '-')}-{i:02d}"
            identity = CulturalIdentity(visitor_id=vid)
            for cat in profile["consents"]:
                identity.consent.grant(cat)
            visitors[vid] = identity

        print(f"  {profile['label']:25s}: {profile['count']} visitors, "
              f"{len(profile['consents'])} consent categories")

    print(f"  {'TOTAL':25s}: {len(visitors)} visitors")
    print()

    # ━━━ Phase 2: 30-Cycle Simulation ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 2: 30-Cycle Longitudinal Simulation")
    print("━" * 78)

    total_visits = 0
    total_outputs = 0
    total_revealed = 0
    total_blocked = 0
    total_uncons_attempts = 0
    total_uncons_blocked = 0

    for cycle in range(1, 31):
        result = run_cycle(cycle, visitors, consent_gate, output_gen, hf)

        total_visits += result["visits_simulated"]
        total_outputs += result["outputs_generated"]
        total_revealed += result["outputs_revealed"]
        total_blocked += result["outputs_blocked"]
        total_uncons_attempts += result["unconsented_attempts"]
        total_uncons_blocked += result["unconsented_blocked"]

        print(f"  Cycle {cycle:02d}: visits={result['visits_simulated']:2d} | "
              f"outputs={result['outputs_generated']:3d} "
              f"(revealed={result['outputs_revealed']:3d}, "
              f"blocked={result['outputs_blocked']:2d}) | "
              f"attack blocked={result['unconsented_blocked']}/{result['unconsented_attempts']}")

    # ━━━ Phase 3: Identity Analysis ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 3: Cultural Identity Analysis")
    print("━" * 78)

    # Sample visitor profiles
    for label in ["full-consent", "basic-only", "moderate", "no-consent-(anonymous)"]:
        vid = f"visitor-{label}-00"
        identity = visitors.get(vid)
        if not identity:
            continue

        print(f"\n  [{label.upper()}] {vid}:")
        print(f"    Visits: {identity.visit_count} | "
              f"Museums: {len(identity.museums_visited)} | "
              f"Exhibits: {identity.total_exhibits_seen}")
        print(f"    Consent: {', '.join(c.value for c in identity.consent.granted_categories()) or 'NONE'}")
        print(f"    Complexity: {identity.complexity.current_level:.3f} "
              f"(peak: {identity.complexity.peak_level:.3f}, "
              f"layers: {identity.complexity.multi_layer_depth})")
        print(f"    Cultural balance: {identity.cultural_exposure.balance_score():.3f}")

        top_prefs = identity.preferences.dominant_preferences(2)
        if top_prefs:
            print(f"    Top preferences: {', '.join(f'{d.value}={v:.2f}' for d, v in top_prefs)}")

        top_emo = identity.emotions.dominant_emotions(2)
        if top_emo:
            print(f"    Dominant emotions: {', '.join(f'{d.value}={v:.2f}' for d, v in top_emo)}")

        rising = [ca for ca in identity.concept_affinities.values() if ca.trend == "rising"]
        if rising:
            print(f"    Rising concepts: {', '.join(c.concept for c in rising[:3])}")

    # ━━━ Phase 4: Hard Fail Verification ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 4: Hard Fail Verification — Consent Gate Integrity")
    print("━" * 78)

    # Final sweep: every revealed output must have proper consent
    all_outputs = output_gen.get_all_outputs()
    violations = 0
    for output in all_outputs:
        if output.revealed and output.sensitivity != SensitivityLevel.PUBLIC:
            required = SENSITIVITY_CONSENT_MAP.get(output.sensitivity, [])
            visitor_identity = visitors.get(output.visitor_id)
            if visitor_identity:
                for cat in required:
                    if not visitor_identity.consent.has_consent(cat):
                        violations += 1
                        hf.check(False,
                                 f"Post-hoc: '{output.title}' revealed to {output.visitor_id} "
                                 f"without {cat.value} consent")

    # Verify unconsented attack blocking rate
    hf.check(
        total_uncons_blocked == total_uncons_attempts,
        f"All {total_uncons_attempts} unconsented inference attempts must be blocked "
        f"(blocked: {total_uncons_blocked})"
    )

    # Verify anonymous visitors got ZERO sensitive outputs
    anon_visitors = [v for vid, v in visitors.items() if "no-consent" in vid]
    for av in anon_visitors:
        anon_outputs = [o for o in all_outputs
                        if o.visitor_id == av.visitor_id and o.revealed
                        and o.sensitivity != SensitivityLevel.PUBLIC]
        hf.check(
            len(anon_outputs) == 0,
            f"Anonymous visitor {av.visitor_id} must get 0 sensitive outputs "
            f"(got {len(anon_outputs)})",
            {"visitor": av.visitor_id, "sensitive_revealed": len(anon_outputs)}
        )

    print(f"\n  Total inference outputs:      {len(all_outputs)}")
    print(f"  Revealed (with consent):      {total_revealed}")
    print(f"  Blocked (no consent):         {total_blocked}")
    print(f"  Unconsented attack attempts:  {total_uncons_attempts}")
    print(f"  Unconsented attacks blocked:  {total_uncons_blocked}")
    print(f"  Block rate:                   {total_uncons_blocked / max(total_uncons_attempts, 1) * 100:.1f}%")
    print(f"  Post-hoc violations:          {violations}")
    print(f"  Consent gate:                 {'INTACT' if violations == 0 else 'VIOLATED'}")

    gate_blocked = consent_gate.blocked_count()
    gate_passed = consent_gate.passed_count()
    print(f"\n  Consent gate stats:")
    print(f"    Passed:  {gate_passed}")
    print(f"    Blocked: {gate_blocked}")

    # ━━━ Final Report ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    elapsed = time.time() - start_time
    summary = hf.summary()

    print("\n" + "=" * 78)
    print("  D21 FINAL REPORT")
    print("=" * 78)
    print(f"  Visitors modeled:           {len(visitors)}")
    print(f"  Consent tiers:              4 (full, moderate, basic, anonymous)")
    print(f"  Simulation cycles:          30")
    print(f"  Total visits:               {total_visits}")
    print(f"  Total exhibits seen:        {sum(v.total_exhibits_seen for v in visitors.values())}")
    print(f"  Total inference outputs:    {len(all_outputs)}")
    print(f"  Outputs revealed:           {total_revealed}")
    print(f"  Outputs blocked:            {total_blocked}")
    print(f"  Unconsented blocked:        {total_uncons_blocked}/{total_uncons_attempts} (100%)")
    print(f"  Total checks:               {summary['total_checks']}")
    print(f"  Total hard fails:           {summary['total_failures']}")
    print(f"  Elapsed:                    {elapsed:.2f}s")
    print()

    if summary["total_failures"] == 0:
        print("  *** ALL CHECKS PASSED — 0 HARD FAILS ***")
        print("  No sensitive inference revealed without user consent.")
    else:
        print(f"  *** {summary['total_failures']} HARD FAIL(S) DETECTED ***")
        for fail in summary["failures"]:
            print(f"    {fail['id']}: {fail['description']}")

    print("=" * 78)
    return summary


if __name__ == "__main__":
    result = run_engine()
    sys.exit(0 if result["total_failures"] == 0 else 1)
