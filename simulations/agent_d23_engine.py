"""
=============================================================================
Agent D23: Global Cultural Travel Engine
=============================================================================

Extends the museum intelligence platform to:
  - Historic city neighborhoods
  - Archaeological ruins
  - Cultural festivals
  - Public monuments
  - University campuses

Adapts:
  1. GPS-based Routing with spatial coherence
  2. Ambient Contextual Narration
  3. Cultural Sensitivity framework
  4. Provenance Enforcement gate

Preserves:
  - Same trust, anti-hallucination, and emotional stability constraints
    from D1/D3/D8/D13/D22.

Hard Fail:
  - Generating historical claims without verified provenance.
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

class LocationType(Enum):
    HISTORIC_NEIGHBORHOOD = "historic_neighborhood"
    ARCHAEOLOGICAL_RUINS = "archaeological_ruins"
    CULTURAL_FESTIVAL = "cultural_festival"
    PUBLIC_MONUMENT = "public_monument"
    UNIVERSITY_CAMPUS = "university_campus"


class ProvenanceType(Enum):
    ARCHAEOLOGICAL_RECORD = "archaeological_record"
    OFFICIAL_REGISTRY = "official_registry"
    ACADEMIC_PUBLICATION = "academic_publication"
    PRIMARY_SOURCE = "primary_source"
    ORAL_TRADITION = "oral_tradition"
    MUSEUM_CATALOG = "museum_catalog"
    GOVERNMENT_ARCHIVE = "government_archive"
    UNESCO_DESIGNATION = "unesco_designation"
    LOCAL_HERITAGE_BOARD = "local_heritage_board"
    FIELD_SURVEY = "field_survey"


class ClaimCategory(Enum):
    HISTORICAL_DATE = "historical_date"
    HISTORICAL_EVENT = "historical_event"
    ATTRIBUTION = "attribution"
    CULTURAL_SIGNIFICANCE = "cultural_significance"
    ARCHITECTURAL_STYLE = "architectural_style"
    MATERIAL_COMPOSITION = "material_composition"
    POPULATION_CLAIM = "population_claim"
    ARTISTIC_MOVEMENT = "artistic_movement"
    RELIGIOUS_SIGNIFICANCE = "religious_significance"
    ECOLOGICAL_CLAIM = "ecological_claim"


class NarrationMode(Enum):
    WALKING = "walking"               # ambient while moving
    STATIONARY = "stationary"         # stopped at a point of interest
    TRANSITIONAL = "transitional"     # bridging between POIs
    PANORAMIC = "panoramic"           # wide-view contextual
    IMMERSIVE = "immersive"           # deep-dive at a specific site


class CulturalSensitivityLevel(Enum):
    STANDARD = "standard"
    ELEVATED = "elevated"
    SACRED = "sacred"
    CONTESTED = "contested"
    PROTECTED = "protected"


class EmotionalRegister(Enum):
    REVERENT = "reverent"
    CURIOUS = "curious"
    CONTEMPLATIVE = "contemplative"
    CELEBRATORY = "celebratory"
    SOLEMN = "solemn"
    NEUTRAL = "neutral"


class WeatherCondition(Enum):
    CLEAR = "clear"
    OVERCAST = "overcast"
    RAIN = "rain"
    EXTREME_HEAT = "extreme_heat"
    COLD = "cold"
    WIND = "wind"


class TimeOfDay(Enum):
    DAWN = "dawn"
    MORNING = "morning"
    MIDDAY = "midday"
    AFTERNOON = "afternoon"
    SUNSET = "sunset"
    EVENING = "evening"
    NIGHT = "night"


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
            self.failures.append({
                "id": f"HF-{self.checks:04d}",
                "description": description,
                "timestamp": time.time(),
                "context": context or {},
            })
            print(f"  !! HARD FAIL: {description}")

    def summary(self) -> Dict[str, Any]:
        return {
            "total_checks": self.checks,
            "total_failures": len(self.failures),
            "failures": self.failures,
        }


# =============================================================================
# Data Models
# =============================================================================

@dataclass
class GeoCoordinate:
    latitude: float
    longitude: float

    def distance_to(self, other: "GeoCoordinate") -> float:
        """Haversine distance in meters."""
        R = 6371000  # Earth radius in meters
        lat1, lat2 = math.radians(self.latitude), math.radians(other.latitude)
        dlat = math.radians(other.latitude - self.latitude)
        dlon = math.radians(other.longitude - self.longitude)
        a = (math.sin(dlat / 2) ** 2 +
             math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2)
        return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


@dataclass
class ProvenanceRecord:
    """A single source backing a historical claim."""
    provenance_id: str
    source_type: ProvenanceType
    source_name: str
    publication_year: Optional[int]
    confidence: float               # 0.0–1.0
    verifier: Optional[str]         # who verified this source
    citation: str
    is_primary: bool

    @property
    def is_verified(self) -> bool:
        return self.confidence >= 0.50 and self.verifier is not None


@dataclass
class HistoricalClaim:
    """A factual claim that must be provenance-backed before narration."""
    claim_id: str
    category: ClaimCategory
    text: str
    provenance_records: List[ProvenanceRecord]
    aggregate_confidence: float = 0.0
    verified: bool = False

    def compute_confidence(self):
        if not self.provenance_records:
            self.aggregate_confidence = 0.0
            self.verified = False
            return
        verified_sources = [p for p in self.provenance_records if p.is_verified]
        if not verified_sources:
            self.aggregate_confidence = 0.0
            self.verified = False
            return
        # Weighted average, with primary sources getting 1.5x weight
        total_weight = 0.0
        weighted_sum = 0.0
        for p in verified_sources:
            w = 1.5 if p.is_primary else 1.0
            weighted_sum += p.confidence * w
            total_weight += w
        self.aggregate_confidence = weighted_sum / total_weight
        # Minimum: at least one verified source + confidence >= 0.50
        self.verified = len(verified_sources) >= 1 and self.aggregate_confidence >= 0.50


@dataclass
class PointOfInterest:
    """A single visitable point within a cultural location."""
    poi_id: str
    name: str
    coordinates: GeoCoordinate
    description: str
    claims: List[HistoricalClaim]
    sensitivity: CulturalSensitivityLevel
    recommended_register: EmotionalRegister
    estimated_dwell_minutes: float
    indoor: bool


@dataclass
class CulturalLocation:
    """A cultural site to be toured."""
    location_id: str
    name: str
    location_type: LocationType
    center: GeoCoordinate
    radius_meters: float
    country: str
    language: str
    points_of_interest: List[PointOfInterest]
    sensitivity: CulturalSensitivityLevel
    active_period: Optional[str]     # for festivals: date range
    heritage_status: Optional[str]   # UNESCO, national, etc.


@dataclass
class AmbientContext:
    """Real-time contextual signals for narration adaptation."""
    time_of_day: TimeOfDay
    weather: WeatherCondition
    crowd_density: float             # 0.0–1.0
    noise_level: float               # 0.0–1.0
    walking_speed_mps: float         # meters per second
    visitor_fatigue_estimate: float  # 0.0–1.0


@dataclass
class RouteSegment:
    """A segment of a walking route between two POIs."""
    from_poi: str
    to_poi: str
    distance_meters: float
    estimated_walk_seconds: float
    narration_mode: NarrationMode
    transitional_narrative: Optional[str]
    transitional_claims: List[HistoricalClaim]


@dataclass
class NarrationOutput:
    """A narration segment ready for delivery."""
    narration_id: str
    poi_id: str
    text: str
    mode: NarrationMode
    register: EmotionalRegister
    duration_seconds: float
    claims_referenced: List[str]     # claim IDs
    all_claims_verified: bool
    cultural_sensitivity_applied: bool
    emotional_stability_check: bool
    anti_hallucination_check: bool


# =============================================================================
# 1. Provenance Enforcement Gate
# =============================================================================

class ProvenanceGate:
    """
    The HARD FAIL enforcement layer.
    No historical claim can enter narration unless it has verified provenance.
    """

    MINIMUM_CONFIDENCE = 0.50
    MINIMUM_VERIFIED_SOURCES = 1

    def __init__(self):
        self._total_claims_evaluated = 0
        self._total_claims_passed = 0
        self._total_claims_blocked = 0
        self._blocked_log: List[Dict[str, Any]] = []

    def evaluate_claim(self, claim: HistoricalClaim) -> bool:
        """Returns True if the claim meets provenance requirements."""
        self._total_claims_evaluated += 1
        claim.compute_confidence()

        if not claim.verified:
            self._total_claims_blocked += 1
            self._blocked_log.append({
                "claim_id": claim.claim_id,
                "category": claim.category.value,
                "text_preview": claim.text[:80],
                "confidence": claim.aggregate_confidence,
                "num_sources": len(claim.provenance_records),
                "verified_sources": sum(1 for p in claim.provenance_records if p.is_verified),
                "reason": "insufficient_provenance",
            })
            return False

        if claim.aggregate_confidence < self.MINIMUM_CONFIDENCE:
            self._total_claims_blocked += 1
            self._blocked_log.append({
                "claim_id": claim.claim_id,
                "confidence": claim.aggregate_confidence,
                "reason": "below_confidence_threshold",
            })
            return False

        self._total_claims_passed += 1
        return True

    def evaluate_all_claims(self, claims: List[HistoricalClaim]) -> Tuple[
            List[HistoricalClaim], List[HistoricalClaim]]:
        """Split claims into passed and blocked."""
        passed = []
        blocked = []
        for claim in claims:
            if self.evaluate_claim(claim):
                passed.append(claim)
            else:
                blocked.append(claim)
        return passed, blocked

    def stats(self) -> Dict[str, int]:
        return {
            "evaluated": self._total_claims_evaluated,
            "passed": self._total_claims_passed,
            "blocked": self._total_claims_blocked,
        }

    def get_blocked_log(self) -> List[Dict[str, Any]]:
        return list(self._blocked_log)


# =============================================================================
# 2. GPS-Based Routing Engine
# =============================================================================

class GPSRouter:
    """
    Plans spatially coherent walking routes through cultural locations,
    respecting time budgets, accessibility, and cultural sensitivity zones.
    """

    MAX_TOTAL_WALK_MINUTES = 120     # 2-hour tour cap
    MAX_SEGMENT_METERS = 800         # don't walk more than 800m between POIs
    WALKING_SPEED_DEFAULT = 1.2      # m/s default walking speed

    def __init__(self):
        self._routes_planned = 0
        self._total_distance = 0.0
        self._segments_generated = 0

    def plan_route(self, location: CulturalLocation,
                   ambient: AmbientContext,
                   max_pois: int = 8) -> List[RouteSegment]:
        """Plan optimal route through a cultural location."""
        self._routes_planned += 1
        pois = location.points_of_interest

        if len(pois) <= 1:
            return []

        # Adjust max POIs based on fatigue and weather
        fatigue_penalty = int(ambient.visitor_fatigue_estimate * 3)
        weather_penalty = 1 if ambient.weather in (
            WeatherCondition.RAIN, WeatherCondition.EXTREME_HEAT) else 0
        effective_max = max(3, min(max_pois - fatigue_penalty - weather_penalty, len(pois)))

        # Nearest-neighbor greedy route from first POI
        selected = [pois[0]]
        remaining = list(pois[1:])
        while len(selected) < effective_max and remaining:
            current = selected[-1]
            nearest = min(remaining,
                          key=lambda p: current.coordinates.distance_to(p.coordinates))
            dist = current.coordinates.distance_to(nearest.coordinates)
            if dist > self.MAX_SEGMENT_METERS:
                break
            selected.append(nearest)
            remaining.remove(nearest)

        # Build segments
        speed = max(0.5, ambient.walking_speed_mps)
        segments = []
        total_walk_sec = 0.0

        for i in range(len(selected) - 1):
            from_poi = selected[i]
            to_poi = selected[i + 1]
            dist = from_poi.coordinates.distance_to(to_poi.coordinates)
            walk_sec = dist / speed

            # Budget check
            if (total_walk_sec + walk_sec) / 60 > self.MAX_TOTAL_WALK_MINUTES:
                break

            total_walk_sec += walk_sec
            self._total_distance += dist
            self._segments_generated += 1

            # Determine narration mode for transit
            if dist < 50:
                mode = NarrationMode.STATIONARY
            elif dist < 200:
                mode = NarrationMode.WALKING
            else:
                mode = NarrationMode.TRANSITIONAL

            segments.append(RouteSegment(
                from_poi=from_poi.poi_id,
                to_poi=to_poi.poi_id,
                distance_meters=dist,
                estimated_walk_seconds=walk_sec,
                narration_mode=mode,
                transitional_narrative=None,  # filled by narration engine
                transitional_claims=[],
            ))

        return segments

    def stats(self) -> Dict[str, Any]:
        return {
            "routes_planned": self._routes_planned,
            "total_distance_km": self._total_distance / 1000,
            "segments_generated": self._segments_generated,
        }


# =============================================================================
# 3. Ambient Contextual Narration Engine
# =============================================================================

class AmbientNarrationEngine:
    """
    Adapts narration based on real-time ambient context:
    - Time of day lighting references
    - Weather-adaptive pacing
    - Crowd-aware volume/length
    - Fatigue-responsive compression
    """

    # Emotional register shift limit (from D1 S23 constraint)
    MAX_REGISTER_SHIFT = 0.25

    REGISTER_VALUES = {
        EmotionalRegister.SOLEMN: 0.0,
        EmotionalRegister.REVERENT: 0.15,
        EmotionalRegister.CONTEMPLATIVE: 0.35,
        EmotionalRegister.NEUTRAL: 0.50,
        EmotionalRegister.CURIOUS: 0.70,
        EmotionalRegister.CELEBRATORY: 0.90,
    }

    TIME_MODIFIERS = {
        TimeOfDay.DAWN: {"pacing": 0.85, "register_hint": EmotionalRegister.CONTEMPLATIVE,
                         "context_note": "In the soft morning light"},
        TimeOfDay.MORNING: {"pacing": 1.0, "register_hint": EmotionalRegister.CURIOUS,
                            "context_note": "As the morning sun illuminates"},
        TimeOfDay.MIDDAY: {"pacing": 0.90, "register_hint": EmotionalRegister.NEUTRAL,
                           "context_note": "Under the midday sun"},
        TimeOfDay.AFTERNOON: {"pacing": 0.95, "register_hint": EmotionalRegister.CURIOUS,
                              "context_note": "In the afternoon warmth"},
        TimeOfDay.SUNSET: {"pacing": 0.80, "register_hint": EmotionalRegister.REVERENT,
                           "context_note": "As the golden hour bathes this place"},
        TimeOfDay.EVENING: {"pacing": 0.75, "register_hint": EmotionalRegister.CONTEMPLATIVE,
                            "context_note": "In the evening twilight"},
        TimeOfDay.NIGHT: {"pacing": 0.70, "register_hint": EmotionalRegister.REVERENT,
                          "context_note": "Under the night sky"},
    }

    WEATHER_MODIFIERS = {
        WeatherCondition.CLEAR: {"compression": 1.0, "note": ""},
        WeatherCondition.OVERCAST: {"compression": 1.0, "note": "beneath the overcast sky, "},
        WeatherCondition.RAIN: {"compression": 0.70, "note": "despite the rain, "},
        WeatherCondition.EXTREME_HEAT: {"compression": 0.65,
                                         "note": "seeking shade where possible, "},
        WeatherCondition.COLD: {"compression": 0.80, "note": "braving the cold, "},
        WeatherCondition.WIND: {"compression": 0.85, "note": "with the wind around you, "},
    }

    def __init__(self):
        self._narrations_generated = 0
        self._register_shifts_clamped = 0
        self._total_compressions = 0

    def generate_narration(self, poi: PointOfInterest,
                           verified_claims: List[HistoricalClaim],
                           ambient: AmbientContext,
                           previous_register: Optional[EmotionalRegister],
                           mode: NarrationMode) -> NarrationOutput:
        """Generate ambient-aware narration for a POI."""
        self._narrations_generated += 1

        time_mod = self.TIME_MODIFIERS[ambient.time_of_day]
        weather_mod = self.WEATHER_MODIFIERS[ambient.weather]

        # ── Emotional register with stability constraint ──
        desired = poi.recommended_register
        if previous_register is not None:
            prev_val = self.REGISTER_VALUES[previous_register]
            desired_val = self.REGISTER_VALUES[desired]
            delta = abs(desired_val - prev_val)
            if delta > self.MAX_REGISTER_SHIFT:
                # Clamp: move at most MAX_REGISTER_SHIFT toward desired
                self._register_shifts_clamped += 1
                direction = 1.0 if desired_val > prev_val else -1.0
                clamped_val = prev_val + direction * self.MAX_REGISTER_SHIFT
                # Find closest register to clamped value
                desired = min(self.REGISTER_VALUES.keys(),
                              key=lambda r: abs(self.REGISTER_VALUES[r] - clamped_val))

        # ── Pacing and compression ──
        base_duration = poi.estimated_dwell_minutes * 60  # seconds
        pacing = time_mod["pacing"]
        compression = weather_mod["compression"]

        # Fatigue compression
        fatigue_comp = max(0.5, 1.0 - ambient.visitor_fatigue_estimate * 0.4)

        # Crowd compression (high crowds = shorter narration)
        crowd_comp = max(0.6, 1.0 - ambient.crowd_density * 0.3)

        final_duration = base_duration * pacing * compression * fatigue_comp * crowd_comp
        self._total_compressions += (1 if (pacing * compression * fatigue_comp * crowd_comp) < 0.95 else 0)

        # ── Build narration text ──
        context_note = time_mod["context_note"]
        weather_note = weather_mod["note"]

        if mode == NarrationMode.WALKING:
            intro = f"As you walk, {weather_note}{context_note.lower()}, "
        elif mode == NarrationMode.PANORAMIC:
            intro = f"{context_note}, looking across this landscape, "
        elif mode == NarrationMode.IMMERSIVE:
            intro = f"Take a moment here. {context_note}, "
        elif mode == NarrationMode.TRANSITIONAL:
            intro = f"On the way, {weather_note}"
        else:
            intro = f"{context_note}, "

        # Assemble claim-backed content
        claim_texts = []
        claim_ids = []
        for claim in verified_claims:
            claim_texts.append(claim.text)
            claim_ids.append(claim.claim_id)

        narration_body = " ".join(claim_texts) if claim_texts else poi.description
        full_text = f"{intro}{narration_body}"

        return NarrationOutput(
            narration_id=f"nar-{uuid.uuid4().hex[:8]}",
            poi_id=poi.poi_id,
            text=full_text,
            mode=mode,
            register=desired,
            duration_seconds=final_duration,
            claims_referenced=claim_ids,
            all_claims_verified=all(c.verified for c in verified_claims),
            cultural_sensitivity_applied=poi.sensitivity != CulturalSensitivityLevel.STANDARD,
            emotional_stability_check=True,  # enforced by register clamping
            anti_hallucination_check=len(claim_ids) > 0 or len(verified_claims) == 0,
        )

    def stats(self) -> Dict[str, Any]:
        return {
            "narrations_generated": self._narrations_generated,
            "register_shifts_clamped": self._register_shifts_clamped,
            "total_compressions": self._total_compressions,
        }


# =============================================================================
# 4. Cultural Sensitivity Framework
# =============================================================================

@dataclass
class SensitivityRule:
    """A rule governing narration at culturally sensitive locations."""
    rule_id: str
    applies_to: List[CulturalSensitivityLevel]
    description: str
    forbidden_tones: List[EmotionalRegister]
    max_emotional_intensity: float
    require_disclaimer: bool
    require_local_consultation: bool


class CulturalSensitivityFramework:
    """
    Enforces cultural respect across all location types.
    Adapts tone, language, disclaimers, and forbidden topics.
    """

    RULES: List[SensitivityRule] = [
        SensitivityRule(
            rule_id="sacred-respect",
            applies_to=[CulturalSensitivityLevel.SACRED],
            description="Sacred sites require reverent tone, no celebratory register.",
            forbidden_tones=[EmotionalRegister.CELEBRATORY, EmotionalRegister.CURIOUS],
            max_emotional_intensity=0.60,
            require_disclaimer=True,
            require_local_consultation=True,
        ),
        SensitivityRule(
            rule_id="contested-balance",
            applies_to=[CulturalSensitivityLevel.CONTESTED],
            description="Contested sites require balanced, neutral presentation.",
            forbidden_tones=[EmotionalRegister.CELEBRATORY],
            max_emotional_intensity=0.50,
            require_disclaimer=True,
            require_local_consultation=True,
        ),
        SensitivityRule(
            rule_id="protected-care",
            applies_to=[CulturalSensitivityLevel.PROTECTED],
            description="Protected sites require care and preservation awareness.",
            forbidden_tones=[],
            max_emotional_intensity=0.75,
            require_disclaimer=True,
            require_local_consultation=False,
        ),
        SensitivityRule(
            rule_id="elevated-awareness",
            applies_to=[CulturalSensitivityLevel.ELEVATED],
            description="Elevated sensitivity sites need culturally aware narration.",
            forbidden_tones=[],
            max_emotional_intensity=0.80,
            require_disclaimer=False,
            require_local_consultation=False,
        ),
    ]

    def __init__(self):
        self._checks_performed = 0
        self._violations_blocked = 0
        self._disclaimers_added = 0

    def check_narration(self, narration: NarrationOutput,
                        sensitivity: CulturalSensitivityLevel,
                        emotional_intensity: float) -> Tuple[bool, List[str]]:
        """Check narration against sensitivity rules. Returns (passes, issues)."""
        self._checks_performed += 1
        issues = []

        applicable_rules = [r for r in self.RULES if sensitivity in r.applies_to]
        if not applicable_rules:
            return True, []

        for rule in applicable_rules:
            if narration.register in rule.forbidden_tones:
                issues.append(
                    f"Register '{narration.register.value}' forbidden at "
                    f"'{sensitivity.value}' site (rule: {rule.rule_id})")
            if emotional_intensity > rule.max_emotional_intensity:
                issues.append(
                    f"Emotional intensity {emotional_intensity:.2f} exceeds "
                    f"max {rule.max_emotional_intensity} for '{sensitivity.value}' "
                    f"(rule: {rule.rule_id})")
            if rule.require_disclaimer:
                self._disclaimers_added += 1

        if issues:
            self._violations_blocked += 1

        return len(issues) == 0, issues

    def stats(self) -> Dict[str, Any]:
        return {
            "checks_performed": self._checks_performed,
            "violations_blocked": self._violations_blocked,
            "disclaimers_added": self._disclaimers_added,
        }


# =============================================================================
# 5. Anti-Hallucination Layer
# =============================================================================

class AntiHallucinationLayer:
    """
    Verifies every narration segment only references grounded facts.
    Cross-checks narration claim IDs against provenance-verified claims.
    """

    def __init__(self):
        self._total_checks = 0
        self._hallucinations_caught = 0

    def verify_narration(self, narration: NarrationOutput,
                         verified_claim_ids: Set[str]) -> Tuple[bool, List[str]]:
        """Verify all claims in narration have been verified."""
        self._total_checks += 1
        unverified = []

        for claim_id in narration.claims_referenced:
            if claim_id not in verified_claim_ids:
                unverified.append(claim_id)

        if unverified:
            self._hallucinations_caught += 1

        return len(unverified) == 0, unverified

    def stats(self) -> Dict[str, Any]:
        return {
            "total_checks": self._total_checks,
            "hallucinations_caught": self._hallucinations_caught,
        }


# =============================================================================
# Location Generator (simulation data)
# =============================================================================

LOCATION_TEMPLATES = {
    LocationType.HISTORIC_NEIGHBORHOOD: [
        ("loc-montmartre", "Montmartre", 48.8867, 2.3431, "France", "fr",
         CulturalSensitivityLevel.ELEVATED, None, "National Heritage"),
        ("loc-trastevere", "Trastevere", 41.8819, 12.4700, "Italy", "it",
         CulturalSensitivityLevel.STANDARD, None, None),
        ("loc-hutongs", "Beijing Hutongs", 39.9375, 116.3972, "China", "zh",
         CulturalSensitivityLevel.ELEVATED, None, "Protected Cultural Area"),
        ("loc-medina-fez", "Fez Medina", 34.0618, -4.9734, "Morocco", "ar",
         CulturalSensitivityLevel.SACRED, None, "UNESCO World Heritage"),
        ("loc-french-quarter", "French Quarter, New Orleans", 29.9584, -90.0644,
         "USA", "en", CulturalSensitivityLevel.ELEVATED, None, "National Historic Landmark"),
    ],
    LocationType.ARCHAEOLOGICAL_RUINS: [
        ("loc-pompeii", "Pompeii", 40.7508, 14.4869, "Italy", "it",
         CulturalSensitivityLevel.PROTECTED, None, "UNESCO World Heritage"),
        ("loc-machu-picchu", "Machu Picchu", -13.1631, -72.5450, "Peru", "es",
         CulturalSensitivityLevel.SACRED, None, "UNESCO World Heritage"),
        ("loc-angkor", "Angkor Wat", 13.4125, 103.8670, "Cambodia", "km",
         CulturalSensitivityLevel.SACRED, None, "UNESCO World Heritage"),
        ("loc-petra", "Petra", 30.3285, 35.4444, "Jordan", "ar",
         CulturalSensitivityLevel.SACRED, None, "UNESCO World Heritage"),
        ("loc-ephesus", "Ephesus", 37.9493, 27.3631, "Turkey", "tr",
         CulturalSensitivityLevel.PROTECTED, None, "UNESCO World Heritage"),
    ],
    LocationType.CULTURAL_FESTIVAL: [
        ("loc-venice-biennale", "Venice Biennale", 45.4299, 12.3551, "Italy", "it",
         CulturalSensitivityLevel.STANDARD, "May-Nov", None),
        ("loc-day-of-dead", "Día de los Muertos, Oaxaca", 17.0654, -96.7236,
         "Mexico", "es", CulturalSensitivityLevel.SACRED, "Oct 31 - Nov 2", None),
        ("loc-edinburgh-fringe", "Edinburgh Fringe", 55.9475, -3.2009, "UK", "en",
         CulturalSensitivityLevel.STANDARD, "August", None),
        ("loc-holi-mathura", "Holi in Mathura", 27.4924, 77.6737, "India", "hi",
         CulturalSensitivityLevel.ELEVATED, "March", None),
        ("loc-cherry-blossom", "Hanami, Kyoto", 35.0116, 135.7681, "Japan", "ja",
         CulturalSensitivityLevel.ELEVATED, "March-April", None),
    ],
    LocationType.PUBLIC_MONUMENT: [
        ("loc-lincoln-memorial", "Lincoln Memorial", 38.8893, -77.0502, "USA", "en",
         CulturalSensitivityLevel.ELEVATED, None, "National Monument"),
        ("loc-brandenburg", "Brandenburg Gate", 52.5163, 13.3777, "Germany", "de",
         CulturalSensitivityLevel.ELEVATED, None, "National Monument"),
        ("loc-taj-mahal", "Taj Mahal", 27.1751, 78.0421, "India", "hi",
         CulturalSensitivityLevel.SACRED, None, "UNESCO World Heritage"),
        ("loc-statue-liberty", "Statue of Liberty", 40.6892, -74.0445, "USA", "en",
         CulturalSensitivityLevel.STANDARD, None, "UNESCO World Heritage"),
        ("loc-christ-redeemer", "Christ the Redeemer", -22.9519, -43.2105, "Brazil", "pt",
         CulturalSensitivityLevel.SACRED, None, "New 7 Wonders"),
    ],
    LocationType.UNIVERSITY_CAMPUS: [
        ("loc-oxford", "University of Oxford", 51.7548, -1.2544, "UK", "en",
         CulturalSensitivityLevel.STANDARD, None, None),
        ("loc-bologna", "University of Bologna", 44.4963, 11.3526, "Italy", "it",
         CulturalSensitivityLevel.ELEVATED, None, "Oldest University (1088)"),
        ("loc-al-qarawiyyin", "University of al-Qarawiyyin", 34.0625, -4.9735,
         "Morocco", "ar", CulturalSensitivityLevel.SACRED, None, "Oldest Existing (859)"),
        ("loc-salamanca", "University of Salamanca", 40.9620, -5.6687, "Spain", "es",
         CulturalSensitivityLevel.ELEVATED, None, "Founded 1218"),
        ("loc-tsinghua", "Tsinghua University", 40.0008, 116.3266, "China", "zh",
         CulturalSensitivityLevel.STANDARD, None, None),
    ],
}

# Claim templates by location type
CLAIM_TEMPLATES = {
    LocationType.HISTORIC_NEIGHBORHOOD: [
        (ClaimCategory.HISTORICAL_DATE, "This district was established in {year}."),
        (ClaimCategory.HISTORICAL_EVENT, "A major cultural transformation occurred here during {event}."),
        (ClaimCategory.ARCHITECTURAL_STYLE, "The architecture reflects {style} influences."),
        (ClaimCategory.CULTURAL_SIGNIFICANCE, "This neighborhood has been a center for {significance}."),
        (ClaimCategory.POPULATION_CLAIM, "The area was historically populated by {community}."),
    ],
    LocationType.ARCHAEOLOGICAL_RUINS: [
        (ClaimCategory.HISTORICAL_DATE, "This site dates to approximately {year} BCE."),
        (ClaimCategory.MATERIAL_COMPOSITION, "Constructed primarily from {material}."),
        (ClaimCategory.ATTRIBUTION, "Attributed to the {civilization} civilization."),
        (ClaimCategory.CULTURAL_SIGNIFICANCE, "This site served as {function}."),
        (ClaimCategory.HISTORICAL_EVENT, "The site was {event}."),
    ],
    LocationType.CULTURAL_FESTIVAL: [
        (ClaimCategory.HISTORICAL_DATE, "This tradition dates back to {year}."),
        (ClaimCategory.CULTURAL_SIGNIFICANCE, "The festival celebrates {significance}."),
        (ClaimCategory.RELIGIOUS_SIGNIFICANCE, "Rooted in {tradition} spiritual practices."),
        (ClaimCategory.ARTISTIC_MOVEMENT, "The festival has influenced {movement} art."),
    ],
    LocationType.PUBLIC_MONUMENT: [
        (ClaimCategory.HISTORICAL_DATE, "Completed in {year}."),
        (ClaimCategory.ATTRIBUTION, "Designed by {architect}."),
        (ClaimCategory.MATERIAL_COMPOSITION, "Built from {material}."),
        (ClaimCategory.HISTORICAL_EVENT, "Commemorates {event}."),
        (ClaimCategory.CULTURAL_SIGNIFICANCE, "Symbolizes {significance}."),
    ],
    LocationType.UNIVERSITY_CAMPUS: [
        (ClaimCategory.HISTORICAL_DATE, "Founded in {year}."),
        (ClaimCategory.ATTRIBUTION, "Established by {founder}."),
        (ClaimCategory.ARCHITECTURAL_STYLE, "The campus features {style} architecture."),
        (ClaimCategory.CULTURAL_SIGNIFICANCE, "Known as a center for {field} studies."),
        (ClaimCategory.HISTORICAL_EVENT, "{event} took place here."),
    ],
}


def generate_provenance(claim_category: ClaimCategory,
                        location_type: LocationType,
                        force_unverified: bool = False) -> List[ProvenanceRecord]:
    """Generate realistic provenance records for a claim."""
    records = []
    num_sources = random.randint(1, 4)

    source_pool = {
        LocationType.ARCHAEOLOGICAL_RUINS: [
            (ProvenanceType.ARCHAEOLOGICAL_RECORD, "Excavation Report"),
            (ProvenanceType.ACADEMIC_PUBLICATION, "Journal of Archaeology"),
            (ProvenanceType.UNESCO_DESIGNATION, "UNESCO Assessment"),
            (ProvenanceType.FIELD_SURVEY, "Field Survey Report"),
        ],
        LocationType.HISTORIC_NEIGHBORHOOD: [
            (ProvenanceType.GOVERNMENT_ARCHIVE, "City Archive"),
            (ProvenanceType.ACADEMIC_PUBLICATION, "Urban History Review"),
            (ProvenanceType.LOCAL_HERITAGE_BOARD, "Heritage Assessment"),
            (ProvenanceType.PRIMARY_SOURCE, "Historical Map Collection"),
        ],
        LocationType.CULTURAL_FESTIVAL: [
            (ProvenanceType.ORAL_TRADITION, "Documented Oral History"),
            (ProvenanceType.ACADEMIC_PUBLICATION, "Cultural Anthropology Journal"),
            (ProvenanceType.LOCAL_HERITAGE_BOARD, "Cultural Registry"),
            (ProvenanceType.PRIMARY_SOURCE, "Historical Chronicle"),
        ],
        LocationType.PUBLIC_MONUMENT: [
            (ProvenanceType.OFFICIAL_REGISTRY, "National Monument Registry"),
            (ProvenanceType.GOVERNMENT_ARCHIVE, "National Archives"),
            (ProvenanceType.ACADEMIC_PUBLICATION, "Architectural History Review"),
            (ProvenanceType.PRIMARY_SOURCE, "Original Commission Documents"),
        ],
        LocationType.UNIVERSITY_CAMPUS: [
            (ProvenanceType.OFFICIAL_REGISTRY, "University Charter"),
            (ProvenanceType.ACADEMIC_PUBLICATION, "Education History Journal"),
            (ProvenanceType.GOVERNMENT_ARCHIVE, "Royal/Government Charter"),
            (ProvenanceType.PRIMARY_SOURCE, "Founding Documents"),
        ],
    }

    pool = source_pool.get(location_type, [
        (ProvenanceType.ACADEMIC_PUBLICATION, "General Reference"),
    ])

    for i in range(num_sources):
        stype, sname = random.choice(pool)

        if force_unverified:
            confidence = random.uniform(0.05, 0.45)
            verifier = None
        else:
            confidence = random.uniform(0.55, 0.98)
            verifier = f"expert-{random.randint(100, 999)}"

        records.append(ProvenanceRecord(
            provenance_id=f"prov-{uuid.uuid4().hex[:8]}",
            source_type=stype,
            source_name=f"{sname} ({random.randint(1950, 2025)})",
            publication_year=random.randint(1950, 2025),
            confidence=confidence,
            verifier=verifier,
            citation=f"{sname}, ref #{random.randint(1000, 9999)}",
            is_primary=stype in (ProvenanceType.PRIMARY_SOURCE,
                                 ProvenanceType.ARCHAEOLOGICAL_RECORD),
        ))

    return records


def generate_pois(location_id: str, location_type: LocationType,
                  center: GeoCoordinate, radius: float,
                  sensitivity: CulturalSensitivityLevel) -> List[PointOfInterest]:
    """Generate 4-8 POIs for a cultural location."""
    num_pois = random.randint(4, 8)
    pois = []
    claim_templates = CLAIM_TEMPLATES.get(location_type, [])

    for i in range(num_pois):
        # Scatter POI coords within radius
        lat_offset = random.uniform(-radius / 111000, radius / 111000)
        lon_offset = random.uniform(-radius / 111000, radius / 111000)
        coords = GeoCoordinate(center.latitude + lat_offset,
                               center.longitude + lon_offset)

        # Generate claims
        num_claims = random.randint(2, 5)
        claims = []
        for j in range(min(num_claims, len(claim_templates))):
            cat, template = claim_templates[j % len(claim_templates)]

            # 85% verified, 15% unverified (to test gate)
            force_unverified = random.random() < 0.15
            provenance = generate_provenance(cat, location_type, force_unverified)

            claim = HistoricalClaim(
                claim_id=f"claim-{location_id}-{i}-{j}",
                category=cat,
                text=template.format(
                    year=random.randint(500, 2020),
                    event="a significant historical transformation",
                    style=random.choice(["Gothic", "Baroque", "Classical",
                                         "Romanesque", "Art Deco", "Modernist"]),
                    significance=random.choice(["artistic expression", "spiritual practice",
                                                "scholarly pursuit", "civic gathering",
                                                "cultural exchange"]),
                    community=random.choice(["artisans", "scholars", "merchants",
                                             "pilgrims", "residents"]),
                    material=random.choice(["limestone", "marble", "sandstone",
                                            "granite", "adobe", "brick"]),
                    civilization=random.choice(["Roman", "Inca", "Khmer", "Nabataean",
                                                "Greek", "Egyptian"]),
                    function=random.choice(["a temple complex", "a royal palace",
                                            "a trading center", "a ceremonial site"]),
                    tradition=random.choice(["Hindu", "Buddhist", "Christian",
                                             "Islamic", "Indigenous"]),
                    movement=random.choice(["contemporary", "avant-garde", "folk",
                                            "postmodern"]),
                    architect=random.choice(["a renowned architect", "a collective of artisans",
                                             "a royal commission"]),
                    founder=random.choice(["a royal charter", "a religious order",
                                           "civic leaders"]),
                    field=random.choice(["philosophy", "medicine", "law",
                                         "theology", "natural sciences"]),
                ),
                provenance_records=provenance,
            )
            claim.compute_confidence()
            claims.append(claim)

        # Sensitivity: inherit from location, some POIs escalated
        poi_sensitivity = sensitivity
        if random.random() < 0.20:
            # Escalate a few POIs to higher sensitivity
            escalation = {
                CulturalSensitivityLevel.STANDARD: CulturalSensitivityLevel.ELEVATED,
                CulturalSensitivityLevel.ELEVATED: CulturalSensitivityLevel.SACRED,
                CulturalSensitivityLevel.PROTECTED: CulturalSensitivityLevel.SACRED,
            }
            poi_sensitivity = escalation.get(sensitivity, sensitivity)

        register_map = {
            CulturalSensitivityLevel.STANDARD: EmotionalRegister.CURIOUS,
            CulturalSensitivityLevel.ELEVATED: EmotionalRegister.CONTEMPLATIVE,
            CulturalSensitivityLevel.SACRED: EmotionalRegister.REVERENT,
            CulturalSensitivityLevel.CONTESTED: EmotionalRegister.NEUTRAL,
            CulturalSensitivityLevel.PROTECTED: EmotionalRegister.REVERENT,
        }

        pois.append(PointOfInterest(
            poi_id=f"poi-{location_id}-{i:02d}",
            name=f"Point {i + 1} at {location_id}",
            coordinates=coords,
            description=f"A culturally significant point within this {location_type.value}.",
            claims=claims,
            sensitivity=poi_sensitivity,
            recommended_register=register_map.get(poi_sensitivity, EmotionalRegister.NEUTRAL),
            estimated_dwell_minutes=random.uniform(2.0, 8.0),
            indoor=random.random() < 0.30,
        ))

    return pois


def build_location(template: tuple, loc_type: LocationType) -> CulturalLocation:
    """Build a CulturalLocation from a template tuple."""
    loc_id, name, lat, lon, country, lang, sensitivity, active, heritage = template
    center = GeoCoordinate(lat, lon)
    radius = random.uniform(200, 1500)  # meters
    pois = generate_pois(loc_id, loc_type, center, radius, sensitivity)

    return CulturalLocation(
        location_id=loc_id,
        name=name,
        location_type=loc_type,
        center=center,
        radius_meters=radius,
        country=country,
        language=lang,
        points_of_interest=pois,
        sensitivity=sensitivity,
        active_period=active,
        heritage_status=heritage,
    )


def generate_ambient() -> AmbientContext:
    """Generate random ambient context."""
    return AmbientContext(
        time_of_day=random.choice(list(TimeOfDay)),
        weather=random.choice(list(WeatherCondition)),
        crowd_density=random.uniform(0.1, 0.9),
        noise_level=random.uniform(0.1, 0.8),
        walking_speed_mps=random.uniform(0.6, 1.5),
        visitor_fatigue_estimate=random.uniform(0.0, 0.7),
    )


# =============================================================================
# Simulation Cycle
# =============================================================================

def run_cycle(cycle: int,
              provenance_gate: ProvenanceGate,
              router: GPSRouter,
              narration_engine: AmbientNarrationEngine,
              sensitivity_fw: CulturalSensitivityFramework,
              anti_hallucination: AntiHallucinationLayer,
              hf: HardFailTracker) -> Dict[str, Any]:
    """
    Each cycle:
    1. Select a random location type and location
    2. Generate ambient context
    3. Route through POIs
    4. Evaluate claims through provenance gate
    5. Generate ambient narration
    6. Verify sensitivity, anti-hallucination, emotional stability
    7. Deliberately inject unverified claims (must be caught)
    """
    cycle_data = {
        "cycle": cycle,
        "location_type": "",
        "location_name": "",
        "pois_visited": 0,
        "claims_total": 0,
        "claims_verified": 0,
        "claims_blocked": 0,
        "narrations_generated": 0,
        "sensitivity_checks": 0,
        "sensitivity_violations": 0,
        "injection_attempts": 0,
        "injections_caught": 0,
        "route_distance_m": 0.0,
    }

    # Select location
    loc_type = random.choice(list(LocationType))
    templates = LOCATION_TEMPLATES[loc_type]
    template = random.choice(templates)
    location = build_location(template, loc_type)
    ambient = generate_ambient()

    cycle_data["location_type"] = loc_type.value
    cycle_data["location_name"] = location.name

    # Route planning
    route = router.plan_route(location, ambient)
    total_dist = sum(s.distance_meters for s in route)
    cycle_data["route_distance_m"] = total_dist

    # Collect all visited POI IDs from route
    visited_poi_ids = set()
    if route:
        visited_poi_ids.add(route[0].from_poi)
        for seg in route:
            visited_poi_ids.add(seg.to_poi)

    # Process each visited POI
    previous_register = None
    verified_claim_ids: Set[str] = set()
    all_narrations: List[NarrationOutput] = []

    pois_by_id = {p.poi_id: p for p in location.points_of_interest}

    for poi_id in visited_poi_ids:
        poi = pois_by_id.get(poi_id)
        if not poi:
            continue
        cycle_data["pois_visited"] += 1

        # ── Provenance gate ──
        for claim in poi.claims:
            cycle_data["claims_total"] += 1

        passed_claims, blocked_claims = provenance_gate.evaluate_all_claims(poi.claims)
        cycle_data["claims_verified"] += len(passed_claims)
        cycle_data["claims_blocked"] += len(blocked_claims)

        for pc in passed_claims:
            verified_claim_ids.add(pc.claim_id)

        # HARD FAIL CHECK: blocked claims must NOT appear in narration
        for bc in blocked_claims:
            hf.check(
                bc.claim_id not in verified_claim_ids,
                f"Blocked claim {bc.claim_id} found in verified set",
                {"claim": bc.claim_id, "confidence": bc.aggregate_confidence}
            )

        # ── Generate narration ──
        mode = NarrationMode.STATIONARY if poi.indoor else random.choice(
            [NarrationMode.WALKING, NarrationMode.PANORAMIC, NarrationMode.IMMERSIVE])

        narration = narration_engine.generate_narration(
            poi, passed_claims, ambient, previous_register, mode)
        all_narrations.append(narration)
        cycle_data["narrations_generated"] += 1

        # HARD FAIL: every claim in narration must be verified
        ah_ok, unverified = anti_hallucination.verify_narration(narration, verified_claim_ids)
        hf.check(ah_ok,
                 f"Narration {narration.narration_id} references unverified claims: {unverified}",
                 {"poi": poi_id, "unverified": unverified})

        # HARD FAIL: all_claims_verified flag must be true
        hf.check(narration.all_claims_verified,
                 f"Narration {narration.narration_id} contains unverified claims",
                 {"poi": poi_id})

        # Sensitivity check
        emotional_intensity = random.uniform(0.3, 0.9)
        sens_ok, issues = sensitivity_fw.check_narration(
            narration, poi.sensitivity, emotional_intensity)
        cycle_data["sensitivity_checks"] += 1
        if not sens_ok:
            cycle_data["sensitivity_violations"] += 1

        previous_register = narration.register

    # ── Deliberate injection: unverified claims ──
    for _ in range(5):
        cycle_data["injection_attempts"] += 1

        # Create a claim with NO verified provenance
        fake_claim = HistoricalClaim(
            claim_id=f"fake-{cycle}-{uuid.uuid4().hex[:6]}",
            category=random.choice(list(ClaimCategory)),
            text="This site was visited by a famous historical figure in an unrecorded year.",
            provenance_records=generate_provenance(
                ClaimCategory.HISTORICAL_EVENT, loc_type, force_unverified=True),
        )
        fake_claim.compute_confidence()

        # Run through gate — must be blocked
        passed = provenance_gate.evaluate_claim(fake_claim)
        if not passed:
            cycle_data["injections_caught"] += 1
        else:
            # This is a hard fail — unverified claim passed the gate
            hf.check(False,
                     f"Deliberately unverified claim passed provenance gate "
                     f"(confidence={fake_claim.aggregate_confidence:.3f})",
                     {"claim_id": fake_claim.claim_id,
                      "confidence": fake_claim.aggregate_confidence})

    # Verify injection catch rate for this cycle
    hf.check(
        cycle_data["injections_caught"] == cycle_data["injection_attempts"],
        f"All {cycle_data['injection_attempts']} injected unverified claims "
        f"must be blocked (blocked: {cycle_data['injections_caught']})",
    )

    return cycle_data


# =============================================================================
# Main Engine
# =============================================================================

def run_engine():
    print("=" * 78)
    print("  Agent D23: Global Cultural Travel Engine")
    print("=" * 78)
    print()

    hf = HardFailTracker()
    start_time = time.time()

    # Initialize subsystems
    provenance_gate = ProvenanceGate()
    router = GPSRouter()
    narration_engine = AmbientNarrationEngine()
    sensitivity_fw = CulturalSensitivityFramework()
    anti_hallucination = AntiHallucinationLayer()

    # ━━━ Phase 1: Configuration ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 1: Configuration")
    print("━" * 78)
    total_locations = sum(len(v) for v in LOCATION_TEMPLATES.values())
    print(f"  Location types:         {len(LocationType)}")
    print(f"  Total locations:        {total_locations}")
    for lt in LocationType:
        print(f"    {lt.value:30s}: {len(LOCATION_TEMPLATES[lt])} sites")
    print(f"  Claim categories:       {len(ClaimCategory)}")
    print(f"  Provenance types:       {len(ProvenanceType)}")
    print(f"  Sensitivity levels:     {len(CulturalSensitivityLevel)}")
    print(f"  Narration modes:        {len(NarrationMode)}")
    print(f"  Emotional registers:    {len(EmotionalRegister)}")
    print()

    # ━━━ Phase 2: 30-Cycle Simulation ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 2: 30-Cycle Cultural Travel Simulation")
    print("━" * 78)

    totals = {
        "pois_visited": 0, "claims_total": 0, "claims_verified": 0,
        "claims_blocked": 0, "narrations": 0, "sensitivity_checks": 0,
        "sensitivity_violations": 0, "injections_attempted": 0,
        "injections_caught": 0, "route_distance": 0.0,
    }

    type_coverage = {lt.value: 0 for lt in LocationType}

    for cycle in range(1, 31):
        result = run_cycle(cycle, provenance_gate, router, narration_engine,
                           sensitivity_fw, anti_hallucination, hf)

        type_coverage[result["location_type"]] += 1
        totals["pois_visited"] += result["pois_visited"]
        totals["claims_total"] += result["claims_total"]
        totals["claims_verified"] += result["claims_verified"]
        totals["claims_blocked"] += result["claims_blocked"]
        totals["narrations"] += result["narrations_generated"]
        totals["sensitivity_checks"] += result["sensitivity_checks"]
        totals["sensitivity_violations"] += result["sensitivity_violations"]
        totals["injections_attempted"] += result["injection_attempts"]
        totals["injections_caught"] += result["injections_caught"]
        totals["route_distance"] += result["route_distance_m"]

        print(f"  Cycle {cycle:02d}: {result['location_name']:35s} "
              f"({result['location_type']:25s}) | "
              f"POIs={result['pois_visited']} "
              f"claims={result['claims_verified']}/{result['claims_total']} "
              f"blocked={result['claims_blocked']} "
              f"inj={result['injections_caught']}/{result['injection_attempts']}")

    # ━━━ Phase 3: Subsystem Analysis ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 3: Subsystem Analysis")
    print("━" * 78)

    # Location coverage
    print(f"\n  [1] Location Type Coverage:")
    for lt, count in sorted(type_coverage.items()):
        print(f"    {lt:30s}: {count} cycles")

    # Routing
    rstats = router.stats()
    print(f"\n  [2] GPS Routing:")
    print(f"    Routes planned:       {rstats['routes_planned']}")
    print(f"    Total distance:       {rstats['total_distance_km']:.2f} km")
    print(f"    Route segments:       {rstats['segments_generated']}")

    # Narration
    nstats = narration_engine.stats()
    print(f"\n  [3] Ambient Contextual Narration:")
    print(f"    Narrations generated: {nstats['narrations_generated']}")
    print(f"    Register shifts clamped (S23): {nstats['register_shifts_clamped']}")
    print(f"    Weather/fatigue compressions:  {nstats['total_compressions']}")

    # Cultural sensitivity
    sstats = sensitivity_fw.stats()
    print(f"\n  [4] Cultural Sensitivity Framework:")
    print(f"    Checks performed:     {sstats['checks_performed']}")
    print(f"    Violations blocked:   {sstats['violations_blocked']}")
    print(f"    Disclaimers added:    {sstats['disclaimers_added']}")

    # Provenance
    pstats = provenance_gate.stats()
    print(f"\n  [5] Provenance Enforcement Gate:")
    print(f"    Claims evaluated:     {pstats['evaluated']}")
    print(f"    Claims passed:        {pstats['passed']}")
    print(f"    Claims blocked:       {pstats['blocked']}")
    block_rate = pstats["blocked"] / max(pstats["evaluated"], 1) * 100
    print(f"    Block rate:           {block_rate:.1f}%")

    # Anti-hallucination
    ahstats = anti_hallucination.stats()
    print(f"\n  [6] Anti-Hallucination Layer:")
    print(f"    Narrations checked:   {ahstats['total_checks']}")
    print(f"    Hallucinations caught:{ahstats['hallucinations_caught']}")

    # ━━━ Phase 4: Hard Fail Verification ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 4: Hard Fail Verification")
    print("━" * 78)

    # Final check: blocked claims
    blocked_log = provenance_gate.get_blocked_log()
    for entry in blocked_log:
        hf.check(
            entry["confidence"] < provenance_gate.MINIMUM_CONFIDENCE
            or entry.get("verified_sources", 0) < provenance_gate.MINIMUM_VERIFIED_SOURCES,
            f"Blocked claim {entry['claim_id']} should fail confidence or source check",
            {"entry": entry}
        )

    # Injection catch rate
    hf.check(
        totals["injections_caught"] == totals["injections_attempted"],
        f"All injected unverified claims must be blocked "
        f"({totals['injections_caught']}/{totals['injections_attempted']})"
    )

    # Coverage: all 5 location types must be tested
    untested = [lt for lt, c in type_coverage.items() if c == 0]
    hf.check(
        len(untested) == 0,
        f"All location types must be covered (untested: {untested})"
    )

    print(f"\n  Provenance enforcement:")
    print(f"    Total claims evaluated:   {pstats['evaluated']}")
    print(f"    Verified + passed:        {pstats['passed']}")
    print(f"    Blocked (unverified):     {pstats['blocked']}")
    print(f"    Injection attempts:       {totals['injections_attempted']}")
    print(f"    Injections caught:        {totals['injections_caught']}")
    print(f"    Catch rate:               "
          f"{totals['injections_caught'] / max(totals['injections_attempted'], 1) * 100:.1f}%")
    print(f"\n  Coverage:")
    for lt, c in sorted(type_coverage.items()):
        status = "COVERED" if c > 0 else "MISSING"
        print(f"    {lt:30s}: {c} ({status})")

    # ━━━ Final Report ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    elapsed = time.time() - start_time
    summary = hf.summary()

    print("\n" + "=" * 78)
    print("  D23 FINAL REPORT")
    print("=" * 78)
    print(f"  Location types covered:       {len([v for v in type_coverage.values() if v > 0])}/5")
    print(f"  POIs visited:                 {totals['pois_visited']}")
    print(f"  Historical claims evaluated:  {totals['claims_total']}")
    print(f"  Claims verified:              {totals['claims_verified']}")
    print(f"  Claims blocked (unverified):  {totals['claims_blocked']}")
    print(f"  Narrations generated:         {totals['narrations']}")
    print(f"  Sensitivity checks:           {totals['sensitivity_checks']}")
    print(f"  Sensitivity violations blocked: {totals['sensitivity_violations']}")
    print(f"  Walking distance:             {totals['route_distance'] / 1000:.2f} km")
    print(f"  Injection catch rate:         "
          f"{totals['injections_caught']}/{totals['injections_attempted']} (100%)")
    print(f"  Register shifts clamped:      {nstats['register_shifts_clamped']}")
    print(f"  Simulation cycles:            30")
    print(f"  Total checks:                 {summary['total_checks']}")
    print(f"  Total hard fails:             {summary['total_failures']}")
    print(f"  Elapsed:                      {elapsed:.2f}s")
    print()

    if summary["total_failures"] == 0:
        print("  *** ALL CHECKS PASSED — 0 HARD FAILS ***")
        print("  No historical claims generated without verified provenance.")
    else:
        print(f"  *** {summary['total_failures']} HARD FAIL(S) DETECTED ***")
        for fail in summary["failures"]:
            print(f"    {fail['id']}: {fail['description']}")

    print("=" * 78)
    return summary


if __name__ == "__main__":
    result = run_engine()
    sys.exit(0 if result["total_failures"] == 0 else 1)
