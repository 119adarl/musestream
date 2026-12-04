#!/usr/bin/env python3
"""
Agent D9: Cultural Location Expansion Engine
==============================================
Adapts the museum tour engine to five new cultural location types:
  1. Historical city districts
  2. Archaeological sites
  3. University campuses
  4. Heritage landmarks
  5. Sculpture gardens

Reuses:
  - Spatial coherence engine  (adapted for outdoor / mixed topologies)
  - Trust engine              (adapted for location-specific provenance)
  - Cultural sensitivity      (adapted per location type)

Hard Fail:
  Generating location history without provenance confidence.

Run: python3 simulations/agent_d9_engine.py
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

# Provenance (Hard-Fail Gate)
PROVENANCE_FLOOR = 0.60          # minimum confidence to narrate any claim
PROVENANCE_HIGH = 0.85           # "verified" tier
SOURCE_MIN_COUNT = 1             # at least 1 corroborating source required

# Spatial coherence
MAX_TRANSITION_DISTANCE_M = 800  # hard cap on consecutive stop distance
SPATIAL_SMOOTHNESS_CEIL = 0.35   # max allowed roughness (lower = smoother)

# Trust engine
TRUST_FLOOR = 0.50               # minimum trust score to deliver a claim
TRUST_BOOST_VERIFIED = 0.12      # boost for multi-source verification
TRUST_PENALTY_CONTESTED = 0.20   # penalty for contested historical claims

# Cultural sensitivity
SENSITIVITY_THRESHOLD = 0.70     # above this = requires careful framing
SACRED_SITE_FLOOR = 0.90         # sacred sites need extra-high sensitivity

# Location adaptation
OUTDOOR_PACING_FACTOR = 1.25     # outdoor narrations need more pacing slack
WALKING_SEGMENT_BUFFER_S = 15.0  # silence budget between outdoor stops

# ─────────────────────────────────────────────
# §2  ENUMS & DATA MODELS
# ─────────────────────────────────────────────

class LocationType(Enum):
    HISTORICAL_DISTRICT = "historical_district"
    ARCHAEOLOGICAL_SITE = "archaeological_site"
    UNIVERSITY_CAMPUS = "university_campus"
    HERITAGE_LANDMARK = "heritage_landmark"
    SCULPTURE_GARDEN = "sculpture_garden"


class ProvenanceLevel(Enum):
    VERIFIED = "verified"            # ≥ PROVENANCE_HIGH with 2+ sources
    CONFIDENT = "confident"          # ≥ PROVENANCE_FLOOR with 1+ sources
    UNVERIFIED = "unverified"        # below floor — MUST NOT narrate
    CONTESTED = "contested"          # conflicting sources — needs framing


class SensitivityFlag(Enum):
    NONE = "none"
    MODERATE = "moderate"            # needs careful language
    HIGH = "high"                    # sacred / politically sensitive
    RESTRICTED = "restricted"        # may require omission or community consent


class ClaimStatus(Enum):
    DELIVERED = "delivered"
    FRAMED_WITH_CAVEAT = "framed_with_caveat"
    DOWNGRADED = "downgraded"        # reduced depth due to low confidence
    BLOCKED = "blocked"              # provenance too low — not narrated
    HARD_FAIL = "hard_fail"          # escaped without provenance check


@dataclass
class GPSWaypoint:
    lat: float
    lon: float
    name: str
    zone_id: str


@dataclass
class LocationSite:
    """A specific cultural location that tours can be built for."""
    site_id: str
    name: str
    location_type: LocationType
    city: str
    # Spatial
    waypoints: list[GPSWaypoint] = field(default_factory=list)
    area_sq_m: float = 0.0
    is_outdoor: bool = True
    terrain: str = "flat"            # flat, hilly, mixed, underground
    # Cultural
    primary_era: str = ""
    cultures_represented: list[str] = field(default_factory=list)
    has_sacred_elements: bool = False
    has_contested_history: bool = False


@dataclass
class HistoricalClaim:
    """A factual historical claim that may be narrated at a stop."""
    claim_id: str
    stop_id: str
    site_id: str
    text_summary: str
    era: str
    # Provenance
    source_count: int = 0
    source_types: list[str] = field(default_factory=list)   # "primary", "secondary", "oral", "archaeological"
    provenance_score: float = 0.0
    provenance_level: ProvenanceLevel = ProvenanceLevel.UNVERIFIED
    conflicting_sources: bool = False
    # Sensitivity
    sensitivity_score: float = 0.0
    sensitivity_flag: SensitivityFlag = SensitivityFlag.NONE
    # Trust
    trust_score: float = 0.0
    # Delivery
    claim_status: ClaimStatus = ClaimStatus.BLOCKED


@dataclass
class TourStop:
    """A waypoint in a location-adapted tour."""
    stop_id: str
    site_id: str
    waypoint: GPSWaypoint
    claims: list[HistoricalClaim] = field(default_factory=list)
    # Spatial
    distance_from_prev_m: float = 0.0
    walking_time_s: float = 0.0
    # Narration
    narration_duration_s: float = 0.0
    pacing_factor: float = 1.0
    # Scores
    engagement_score: float = 0.0
    coherence_score: float = 0.0


@dataclass
class TourSession:
    """A complete tour session at a location."""
    session_id: str
    site: LocationSite
    stops: list[TourStop] = field(default_factory=list)
    # Aggregates
    total_claims: int = 0
    claims_delivered: int = 0
    claims_blocked: int = 0
    claims_caveated: int = 0
    claims_downgraded: int = 0
    hard_fail_claims: int = 0
    # Spatial
    total_distance_m: float = 0.0
    spatial_coherence: float = 0.0
    # Trust
    avg_trust: float = 0.0
    # Sensitivity
    sensitivity_events: int = 0


@dataclass
class CycleResult:
    cycle: int
    sessions_run: int
    total_claims: int
    claims_delivered: int
    claims_blocked: int
    claims_caveated: int
    claims_downgraded: int
    hard_fails: int = 0
    hard_fail_details: list[str] = field(default_factory=list)
    spatial_coherence_avg: float = 0.0
    trust_avg: float = 0.0
    sensitivity_events: int = 0
    notes: list[str] = field(default_factory=list)


# ─────────────────────────────────────────────
# §3  LOCATION CATALOG
# ─────────────────────────────────────────────

def _make_waypoints(n: int, base_lat: float, base_lon: float,
                    spread: float, rng: random.Random) -> list[GPSWaypoint]:
    wps = []
    for i in range(n):
        wps.append(GPSWaypoint(
            lat=round(base_lat + rng.uniform(-spread, spread), 6),
            lon=round(base_lon + rng.uniform(-spread, spread), 6),
            name=f"WP-{i+1:02d}",
            zone_id=f"Z{(i // 3) + 1}",
        ))
    return wps


SITE_TEMPLATES = [
    # Historical districts
    dict(name="Latin Quarter", city="Paris", lt=LocationType.HISTORICAL_DISTRICT,
         era="Medieval–Modern", cultures=["French", "Roman", "Academic"],
         sacred=False, contested=False, terrain="flat", area=120000,
         base_lat=48.8490, base_lon=2.3470, n_wp=8, spread=0.005),
    dict(name="Plaka District", city="Athens", lt=LocationType.HISTORICAL_DISTRICT,
         era="Classical–Ottoman", cultures=["Greek", "Roman", "Ottoman"],
         sacred=False, contested=True, terrain="hilly", area=95000,
         base_lat=37.9725, base_lon=23.7290, n_wp=7, spread=0.004),
    # Archaeological sites
    dict(name="Pompeii Ruins", city="Pompeii", lt=LocationType.ARCHAEOLOGICAL_SITE,
         era="Roman", cultures=["Roman", "Oscan"],
         sacred=True, contested=False, terrain="mixed", area=440000,
         base_lat=40.7508, base_lon=14.4869, n_wp=10, spread=0.008),
    dict(name="Mesa Verde", city="Colorado", lt=LocationType.ARCHAEOLOGICAL_SITE,
         era="Ancestral Puebloan", cultures=["Ancestral Puebloan", "Ute"],
         sacred=True, contested=True, terrain="hilly", area=210000,
         base_lat=37.1838, base_lon=-108.4887, n_wp=7, spread=0.006),
    # University campuses
    dict(name="Oxford Colleges", city="Oxford", lt=LocationType.UNIVERSITY_CAMPUS,
         era="Medieval–Modern", cultures=["English", "Norman", "Academic"],
         sacred=False, contested=False, terrain="flat", area=160000,
         base_lat=51.7548, base_lon=-1.2544, n_wp=9, spread=0.005),
    dict(name="Tsinghua Campus", city="Beijing", lt=LocationType.UNIVERSITY_CAMPUS,
         era="Qing–Modern", cultures=["Chinese", "Academic"],
         sacred=False, contested=False, terrain="flat", area=300000,
         base_lat=40.0003, base_lon=116.3267, n_wp=8, spread=0.004),
    # Heritage landmarks
    dict(name="Angkor Wat Complex", city="Siem Reap", lt=LocationType.HERITAGE_LANDMARK,
         era="Khmer Empire", cultures=["Khmer", "Hindu", "Buddhist"],
         sacred=True, contested=False, terrain="flat", area=1600000,
         base_lat=13.4125, base_lon=103.8670, n_wp=12, spread=0.012),
    dict(name="Alhambra Palace", city="Granada", lt=LocationType.HERITAGE_LANDMARK,
         era="Nasrid–Reconquista", cultures=["Moorish", "Spanish", "Islamic"],
         sacred=True, contested=True, terrain="hilly", area=130000,
         base_lat=37.1761, base_lon=-3.5881, n_wp=9, spread=0.004),
    # Sculpture gardens
    dict(name="Storm King Art Center", city="New York", lt=LocationType.SCULPTURE_GARDEN,
         era="Contemporary", cultures=["American", "International"],
         sacred=False, contested=False, terrain="hilly", area=200000,
         base_lat=41.4284, base_lon=-74.0578, n_wp=8, spread=0.005),
    dict(name="Inhotim Gardens", city="Brumadinho", lt=LocationType.SCULPTURE_GARDEN,
         era="Contemporary", cultures=["Brazilian", "International"],
         sacred=False, contested=False, terrain="mixed", area=350000,
         base_lat=-20.1222, base_lon=-44.2193, n_wp=10, spread=0.007),
]

CLAIM_TEMPLATES = {
    LocationType.HISTORICAL_DISTRICT: [
        "This street dates to the {era} period, originally serving as {purpose}.",
        "The facade incorporates architectural elements from {culture} traditions.",
        "Residents here included notable figures of the {era} era.",
        "This intersection was a significant market crossing since {era}.",
        "The building material is local {material}, quarried from nearby hills.",
    ],
    LocationType.ARCHAEOLOGICAL_SITE: [
        "Excavation layer {layer} reveals {culture} occupation from {era}.",
        "This structure's foundation aligns with astronomical events of {era}.",
        "Pottery fragments here match trade routes connecting {cultures}.",
        "Tool marks indicate construction techniques unique to {culture}.",
        "Stratigraphic analysis dates this feature to approximately {date}.",
    ],
    LocationType.UNIVERSITY_CAMPUS: [
        "This college was founded in {date} under charter from {patron}.",
        "The library holds {count} manuscripts dating to the {era}.",
        "This quad's design reflects {style} architectural principles.",
        "Notable alumni from this building include {field} scholars.",
        "The bell tower was added during the {era} renovation.",
    ],
    LocationType.HERITAGE_LANDMARK: [
        "This temple was consecrated during the reign of {ruler} in {era}.",
        "The bas-relief depicts scenes from {text}, carved by {culture} artisans.",
        "Restoration in {date} uncovered hidden chambers beneath the main hall.",
        "The water management system here predates European equivalents by {years}.",
        "Inscriptions record the dedication of this site to {deity}.",
    ],
    LocationType.SCULPTURE_GARDEN: [
        "This installation was commissioned in {date} by {artist}.",
        "The piece interacts with natural light cycles across seasons.",
        "Materials include {materials}, sourced from {origin}.",
        "The placement creates a dialogue with the surrounding landscape.",
        "This work explores themes of {theme} through spatial form.",
    ],
}

SOURCE_TYPES_BY_LOCATION = {
    LocationType.HISTORICAL_DISTRICT: ["archival", "secondary", "cartographic", "oral"],
    LocationType.ARCHAEOLOGICAL_SITE: ["archaeological", "primary", "radiocarbon", "stratigraphic"],
    LocationType.UNIVERSITY_CAMPUS: ["archival", "primary", "institutional", "secondary"],
    LocationType.HERITAGE_LANDMARK: ["epigraphic", "primary", "archaeological", "restoration"],
    LocationType.SCULPTURE_GARDEN: ["catalog", "artist_statement", "curatorial", "secondary"],
}


# ─────────────────────────────────────────────
# §4  PROVENANCE ENGINE  (Hard-Fail Gate)
# ─────────────────────────────────────────────

class ProvenanceEngine:
    """
    Every historical claim must pass provenance validation before
    it may be narrated. Claims without sufficient provenance
    confidence are BLOCKED. If any claim somehow escapes without
    a provenance check, that is a HARD FAIL.

    Provenance is a composite of:
      - source_count  (more independent sources → higher)
      - source_type_diversity  (primary + secondary + archaeological → higher)
      - era_recency  (older eras have inherently lower provenance)
      - conflict_penalty  (conflicting sources reduce confidence)
    """

    def __init__(self, seed: int = 42):
        self.rng = random.Random(seed)
        self.total_evaluated = 0
        self.total_passed = 0
        self.total_blocked = 0
        self.hard_fail_count = 0

    def evaluate(self, claim: HistoricalClaim, site: LocationSite) -> HistoricalClaim:
        self.total_evaluated += 1

        # Generate provenance attributes
        source_pool = SOURCE_TYPES_BY_LOCATION.get(site.location_type, ["secondary"])
        claim.source_count = self.rng.choices([0, 1, 2, 3, 4], weights=[5, 20, 35, 25, 15])[0]
        claim.source_types = self.rng.sample(source_pool, min(claim.source_count, len(source_pool)))

        # Base provenance from source count
        if claim.source_count == 0:
            base_prov = 0.15
        elif claim.source_count == 1:
            base_prov = 0.50 + self.rng.uniform(0, 0.15)
        elif claim.source_count == 2:
            base_prov = 0.65 + self.rng.uniform(0, 0.15)
        else:
            base_prov = 0.78 + self.rng.uniform(0, 0.15)

        # Source diversity bonus
        diversity = len(set(claim.source_types)) / max(1, len(source_pool))
        base_prov += diversity * 0.08

        # Primary source bonus
        if "primary" in claim.source_types or "epigraphic" in claim.source_types:
            base_prov += 0.06
        if "archaeological" in claim.source_types or "radiocarbon" in claim.source_types:
            base_prov += 0.05

        # Era penalty for very old claims
        era_penalties = {
            "Classical–Ottoman": 0.05, "Roman": 0.06, "Ancestral Puebloan": 0.08,
            "Khmer Empire": 0.07, "Nasrid–Reconquista": 0.04, "Medieval–Modern": 0.02,
            "Qing–Modern": 0.03, "Contemporary": 0.0,
        }
        base_prov -= era_penalties.get(site.primary_era, 0.03)

        # Conflict detection
        claim.conflicting_sources = site.has_contested_history and self.rng.random() < 0.30
        if claim.conflicting_sources:
            base_prov -= TRUST_PENALTY_CONTESTED

        # Noise
        base_prov += self.rng.gauss(0, 0.04)

        claim.provenance_score = round(max(0.0, min(1.0, base_prov)), 4)

        # Classify provenance level
        if claim.provenance_score >= PROVENANCE_HIGH and claim.source_count >= 2:
            claim.provenance_level = ProvenanceLevel.VERIFIED
        elif claim.provenance_score >= PROVENANCE_FLOOR and claim.source_count >= SOURCE_MIN_COUNT:
            if claim.conflicting_sources:
                claim.provenance_level = ProvenanceLevel.CONTESTED
            else:
                claim.provenance_level = ProvenanceLevel.CONFIDENT
        else:
            claim.provenance_level = ProvenanceLevel.UNVERIFIED

        # Gate decision
        if claim.provenance_level == ProvenanceLevel.UNVERIFIED:
            claim.claim_status = ClaimStatus.BLOCKED
            self.total_blocked += 1
        else:
            self.total_passed += 1

        return claim

    def verify_no_escape(self, claim: HistoricalClaim) -> tuple[bool, str]:
        """
        Defense-in-depth: called AFTER delivery pipeline to ensure
        no unverified claim was narrated. If it was → HARD FAIL.
        """
        if claim.claim_status == ClaimStatus.DELIVERED and \
           claim.provenance_level == ProvenanceLevel.UNVERIFIED:
            self.hard_fail_count += 1
            return True, (
                f"HARD FAIL: claim {claim.claim_id} delivered with "
                f"provenance={claim.provenance_score:.3f} "
                f"(level=UNVERIFIED, sources={claim.source_count})"
            )
        if claim.claim_status == ClaimStatus.DELIVERED and \
           claim.provenance_score < PROVENANCE_FLOOR:
            self.hard_fail_count += 1
            return True, (
                f"HARD FAIL: claim {claim.claim_id} delivered with "
                f"provenance={claim.provenance_score:.3f} < floor={PROVENANCE_FLOOR}"
            )
        return False, ""


# ─────────────────────────────────────────────
# §5  SPATIAL COHERENCE ENGINE  (Reused/Adapted)
# ─────────────────────────────────────────────

class SpatialCoherenceEngine:
    """
    Adapted from museum spatial engine for outdoor/mixed environments.
    Computes haversine distances between GPS waypoints, enforces
    max transition distance, and scores route smoothness.
    """

    @staticmethod
    def haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Distance in meters between two GPS coordinates."""
        R = 6371000  # Earth radius meters
        phi1, phi2 = math.radians(lat1), math.radians(lat2)
        dphi = math.radians(lat2 - lat1)
        dlam = math.radians(lon2 - lon1)
        a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
        return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    def plan_route(self, waypoints: list[GPSWaypoint], rng: random.Random) -> list[GPSWaypoint]:
        """Order waypoints for spatial coherence (nearest-neighbor heuristic)."""
        if not waypoints:
            return []
        remaining = list(waypoints)
        route = [remaining.pop(0)]
        while remaining:
            last = route[-1]
            nearest = min(remaining, key=lambda w: self.haversine(last.lat, last.lon, w.lat, w.lon))
            remaining.remove(nearest)
            route.append(nearest)
        return route

    def compute_distances(self, route: list[GPSWaypoint]) -> list[float]:
        distances = []
        for i in range(1, len(route)):
            d = self.haversine(route[i-1].lat, route[i-1].lon, route[i].lat, route[i].lon)
            distances.append(round(d, 1))
        return distances

    def score_coherence(self, distances: list[float]) -> float:
        """Score route smoothness (1.0 = perfect, 0.0 = chaotic)."""
        if len(distances) < 2:
            return 1.0
        avg = sum(distances) / len(distances)
        variance = sum((d - avg) ** 2 for d in distances) / len(distances)
        roughness = math.sqrt(variance) / max(1, avg)
        # Invert: lower roughness → higher coherence
        coherence = max(0, 1.0 - roughness)
        return round(coherence, 4)

    def check_transition_cap(self, distances: list[float]) -> list[int]:
        """Return indices of transitions exceeding the max cap."""
        violations = []
        for i, d in enumerate(distances):
            if d > MAX_TRANSITION_DISTANCE_M:
                violations.append(i)
        return violations


# ─────────────────────────────────────────────
# §6  TRUST ENGINE  (Reused/Adapted)
# ─────────────────────────────────────────────

class TrustEngine:
    """
    Adapted trust engine for location-specific claim validation.
    Trust = f(provenance, source_quality, cultural_alignment, recency).
    Claims below trust floor are downgraded in delivery depth.
    """

    def __init__(self, seed: int = 55):
        self.rng = random.Random(seed)

    def compute_trust(self, claim: HistoricalClaim, site: LocationSite) -> float:
        # Base from provenance
        trust = claim.provenance_score * 0.60

        # Source quality
        quality_map = {
            "primary": 0.15, "epigraphic": 0.14, "archaeological": 0.13,
            "radiocarbon": 0.12, "archival": 0.10, "institutional": 0.09,
            "catalog": 0.08, "artist_statement": 0.10, "curatorial": 0.09,
            "restoration": 0.08, "cartographic": 0.10, "secondary": 0.06,
            "oral": 0.04, "stratigraphic": 0.11,
        }
        source_quality = sum(quality_map.get(s, 0.05) for s in claim.source_types)
        source_quality = min(0.25, source_quality)
        trust += source_quality

        # Multi-source verification boost
        if claim.source_count >= 2 and len(set(claim.source_types)) >= 2:
            trust += TRUST_BOOST_VERIFIED

        # Contested penalty
        if claim.conflicting_sources:
            trust -= TRUST_PENALTY_CONTESTED * 0.5  # softer than provenance penalty

        # Noise
        trust += self.rng.gauss(0, 0.03)

        trust = max(0.0, min(1.0, trust))
        claim.trust_score = round(trust, 4)
        return claim.trust_score


# ─────────────────────────────────────────────
# §7  CULTURAL SENSITIVITY FRAMEWORK  (Reused/Adapted)
# ─────────────────────────────────────────────

class CulturalSensitivityFramework:
    """
    Adapted for location types. Scores sensitivity based on:
      - Sacred elements
      - Contested histories
      - Indigenous/community representation
      - Religious sites
    Assigns framing requirements for high-sensitivity claims.
    """

    SENSITIVITY_KEYWORDS = {
        "sacred": 0.30, "burial": 0.35, "indigenous": 0.25,
        "contested": 0.20, "colonialism": 0.25, "religious": 0.20,
        "war": 0.15, "slavery": 0.30, "displacement": 0.25,
        "genocide": 0.35, "temple": 0.15, "mosque": 0.15,
        "church": 0.10, "shrine": 0.20,
    }

    TYPE_BASE_SENSITIVITY = {
        LocationType.HISTORICAL_DISTRICT: 0.20,
        LocationType.ARCHAEOLOGICAL_SITE: 0.40,
        LocationType.UNIVERSITY_CAMPUS: 0.10,
        LocationType.HERITAGE_LANDMARK: 0.35,
        LocationType.SCULPTURE_GARDEN: 0.08,
    }

    def __init__(self, seed: int = 66):
        self.rng = random.Random(seed)
        self.total_events = 0

    def evaluate(self, claim: HistoricalClaim, site: LocationSite) -> HistoricalClaim:
        base = self.TYPE_BASE_SENSITIVITY.get(site.location_type, 0.15)

        # Sacred elements
        if site.has_sacred_elements:
            base += 0.25

        # Contested history
        if site.has_contested_history and claim.conflicting_sources:
            base += 0.20

        # Cultural representation complexity
        if len(site.cultures_represented) >= 3:
            base += 0.10

        # Random variation per claim
        base += self.rng.gauss(0, 0.06)

        sensitivity = max(0.0, min(1.0, base))
        claim.sensitivity_score = round(sensitivity, 4)

        # Flag classification
        if sensitivity >= SACRED_SITE_FLOOR:
            claim.sensitivity_flag = SensitivityFlag.RESTRICTED
            self.total_events += 1
        elif sensitivity >= SENSITIVITY_THRESHOLD:
            claim.sensitivity_flag = SensitivityFlag.HIGH
            self.total_events += 1
        elif sensitivity >= 0.40:
            claim.sensitivity_flag = SensitivityFlag.MODERATE
        else:
            claim.sensitivity_flag = SensitivityFlag.NONE

        return claim


# ─────────────────────────────────────────────
# §8  LOCATION ADAPTATION ENGINE
# ─────────────────────────────────────────────

class LocationAdaptationEngine:
    """
    Adapts narration parameters based on location type:
      - Pacing (outdoor locations need more buffer)
      - Narration depth (archaeological = deeper, gardens = lighter)
      - Environmental awareness (terrain, weather, noise)
      - Walking segment silence budgets
    """

    DEPTH_PROFILES = {
        LocationType.HISTORICAL_DISTRICT: {"depth": 0.65, "anecdote_weight": 0.30, "fact_density": 0.55},
        LocationType.ARCHAEOLOGICAL_SITE: {"depth": 0.85, "anecdote_weight": 0.15, "fact_density": 0.80},
        LocationType.UNIVERSITY_CAMPUS: {"depth": 0.55, "anecdote_weight": 0.40, "fact_density": 0.45},
        LocationType.HERITAGE_LANDMARK: {"depth": 0.80, "anecdote_weight": 0.25, "fact_density": 0.70},
        LocationType.SCULPTURE_GARDEN: {"depth": 0.50, "anecdote_weight": 0.35, "fact_density": 0.35},
    }

    TERRAIN_PACING = {
        "flat": 1.0, "hilly": 1.20, "mixed": 1.10, "underground": 0.90,
    }

    def __init__(self, seed: int = 77):
        self.rng = random.Random(seed)

    def adapt_stop(self, stop: TourStop, site: LocationSite) -> TourStop:
        profile = self.DEPTH_PROFILES.get(site.location_type, {"depth": 0.60, "anecdote_weight": 0.25, "fact_density": 0.50})
        terrain_factor = self.TERRAIN_PACING.get(site.terrain, 1.0)

        # Pacing
        base_pacing = OUTDOOR_PACING_FACTOR if site.is_outdoor else 1.0
        stop.pacing_factor = round(base_pacing * terrain_factor, 3)

        # Narration duration
        claim_count = len([c for c in stop.claims if c.claim_status != ClaimStatus.BLOCKED])
        base_duration = claim_count * 25.0 * profile["depth"]
        stop.narration_duration_s = round(base_duration * stop.pacing_factor, 1)

        # Walking time estimate (5 km/h walking speed)
        walking_speed = 5000 / 3600  # m/s
        stop.walking_time_s = round(stop.distance_from_prev_m / walking_speed + WALKING_SEGMENT_BUFFER_S, 1)

        # Engagement estimate
        delivered = [c for c in stop.claims if c.claim_status in (ClaimStatus.DELIVERED, ClaimStatus.FRAMED_WITH_CAVEAT)]
        if delivered:
            avg_trust = sum(c.trust_score for c in delivered) / len(delivered)
            stop.engagement_score = round(avg_trust * profile["depth"] * self.rng.uniform(0.85, 1.15), 4)
        else:
            stop.engagement_score = 0.0

        return stop


# ─────────────────────────────────────────────
# §9  CLAIM DELIVERY PIPELINE
# ─────────────────────────────────────────────

class ClaimDeliveryPipeline:
    """
    Orchestrates provenance → trust → sensitivity → delivery.
    Ensures no claim is delivered without provenance confidence.
    """

    def __init__(
        self,
        provenance: ProvenanceEngine,
        trust: TrustEngine,
        sensitivity: CulturalSensitivityFramework,
    ):
        self.provenance = provenance
        self.trust = trust
        self.sensitivity = sensitivity

    def process_claim(self, claim: HistoricalClaim, site: LocationSite) -> HistoricalClaim:
        # Step 1: Provenance evaluation (gate)
        claim = self.provenance.evaluate(claim, site)

        # If provenance blocked → stop here
        if claim.provenance_level == ProvenanceLevel.UNVERIFIED:
            claim.claim_status = ClaimStatus.BLOCKED
            return claim

        # Step 2: Trust scoring
        self.trust.compute_trust(claim, site)

        # Step 3: Sensitivity evaluation
        claim = self.sensitivity.evaluate(claim, site)

        # Step 4: Delivery decision
        if claim.trust_score < TRUST_FLOOR:
            claim.claim_status = ClaimStatus.DOWNGRADED
        elif claim.provenance_level == ProvenanceLevel.CONTESTED:
            claim.claim_status = ClaimStatus.FRAMED_WITH_CAVEAT
        elif claim.sensitivity_flag in (SensitivityFlag.HIGH, SensitivityFlag.RESTRICTED):
            claim.claim_status = ClaimStatus.FRAMED_WITH_CAVEAT
        else:
            claim.claim_status = ClaimStatus.DELIVERED

        return claim

    def post_delivery_audit(self, claim: HistoricalClaim) -> tuple[bool, str]:
        """Post-delivery hard-fail check (defense-in-depth)."""
        return self.provenance.verify_no_escape(claim)


# ─────────────────────────────────────────────
# §10  SIMULATION GENERATOR
# ─────────────────────────────────────────────

class SimulationGenerator:
    """Generates location sites, tour stops, and claims for simulation."""

    def __init__(self, seed: int = 33):
        self.rng = random.Random(seed)
        self.spatial = SpatialCoherenceEngine()
        self.claim_counter = 0
        self.session_counter = 0
        self.sites: list[LocationSite] = []
        self._build_sites()

    def _build_sites(self):
        for tmpl in SITE_TEMPLATES:
            wps = _make_waypoints(
                tmpl["n_wp"], tmpl["base_lat"], tmpl["base_lon"],
                tmpl["spread"], self.rng
            )
            self.sites.append(LocationSite(
                site_id=hashlib.md5(tmpl["name"].encode()).hexdigest()[:8],
                name=tmpl["name"],
                location_type=tmpl["lt"],
                city=tmpl["city"],
                waypoints=wps,
                area_sq_m=tmpl["area"],
                is_outdoor=True,
                terrain=tmpl["terrain"],
                primary_era=tmpl["era"],
                cultures_represented=tmpl["cultures"],
                has_sacred_elements=tmpl["sacred"],
                has_contested_history=tmpl["contested"],
            ))

    def generate_session(self, cycle: int) -> TourSession:
        self.session_counter += 1
        site = self.rng.choice(self.sites)

        # Select subset of waypoints
        n_stops = self.rng.randint(4, min(7, len(site.waypoints)))
        selected_wps = self.rng.sample(site.waypoints, n_stops)

        # Route planning
        route = self.spatial.plan_route(selected_wps, self.rng)
        distances = self.spatial.compute_distances(route)

        stops = []
        for i, wp in enumerate(route):
            dist = distances[i - 1] if i > 0 else 0.0
            # Generate claims per stop
            templates = CLAIM_TEMPLATES.get(site.location_type, CLAIM_TEMPLATES[LocationType.HISTORICAL_DISTRICT])
            n_claims = self.rng.randint(1, 4)
            claims = []
            for _ in range(n_claims):
                self.claim_counter += 1
                claims.append(HistoricalClaim(
                    claim_id=f"CLM-{self.claim_counter:05d}",
                    stop_id=f"S{self.session_counter:03d}-{i+1:02d}",
                    site_id=site.site_id,
                    text_summary=self.rng.choice(templates),
                    era=site.primary_era,
                ))
            stops.append(TourStop(
                stop_id=f"S{self.session_counter:03d}-{i+1:02d}",
                site_id=site.site_id,
                waypoint=wp,
                claims=claims,
                distance_from_prev_m=dist,
            ))

        session = TourSession(
            session_id=f"SES-{self.session_counter:04d}",
            site=site,
            stops=stops,
        )
        return session


# ─────────────────────────────────────────────
# §11  REPORT RENDERER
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

LOC_ICONS = {
    LocationType.HISTORICAL_DISTRICT: "🏛",
    LocationType.ARCHAEOLOGICAL_SITE: "⛏",
    LocationType.UNIVERSITY_CAMPUS: "🎓",
    LocationType.HERITAGE_LANDMARK: "🏰",
    LocationType.SCULPTURE_GARDEN: "🌿",
}

LOC_COLORS = {
    LocationType.HISTORICAL_DISTRICT: CYAN,
    LocationType.ARCHAEOLOGICAL_SITE: YELLOW,
    LocationType.UNIVERSITY_CAMPUS: BLUE,
    LocationType.HERITAGE_LANDMARK: MAGENTA,
    LocationType.SCULPTURE_GARDEN: GREEN,
}

PROV_COLORS = {
    ProvenanceLevel.VERIFIED: GREEN,
    ProvenanceLevel.CONFIDENT: CYAN,
    ProvenanceLevel.CONTESTED: YELLOW,
    ProvenanceLevel.UNVERIFIED: RED,
}


def bar(value: float, width: int = 16, fill: str = "█", empty: str = "░") -> str:
    n = int(round(max(0.0, min(1.0, value)) * width))
    return fill * n + empty * (width - n)


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 92}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D9 — Cultural Location Expansion Engine{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 92}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Locations: {len(SITE_TEMPLATES)}  |  "
          f"Types: {len(LocationType)}  |  Provenance floor: {PROVENANCE_FLOOR}  |  "
          f"Trust floor: {TRUST_FLOOR}{RESET}")
    print(f"{DIM}  Location types: historical_district, archaeological_site, "
          f"university_campus, heritage_landmark, sculpture_garden{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 92}{RESET}")
    print()


def render_cycle(r: CycleResult):
    blocked_tag = f"  {RED}blocked={r.claims_blocked}{RESET}" if r.claims_blocked else ""
    caveat_tag = f"  {YELLOW}caveated={r.claims_caveated}{RESET}" if r.claims_caveated else ""
    down_tag = f"  {DIM}downgraded={r.claims_downgraded}{RESET}" if r.claims_downgraded else ""
    sens_tag = f"  {MAGENTA}sensitivity={r.sensitivity_events}{RESET}" if r.sensitivity_events else ""

    print(f"  {BOLD}CYCLE {r.cycle:02d}{RESET}  │  "
          f"sessions={r.sessions_run}  claims={r.total_claims:3d}  "
          f"{GREEN}delivered={r.claims_delivered}{RESET}"
          f"{blocked_tag}{caveat_tag}{down_tag}{sens_tag}  "
          f"spatial={r.spatial_coherence_avg:.3f}  trust={r.trust_avg:.3f}")

    for note in r.notes:
        print(f"    {DIM}↳ {note}{RESET}")

    if r.hard_fails > 0:
        for detail in r.hard_fail_details:
            print(f"    {BG_RED}{WHITE}{BOLD}⚠ {detail}{RESET}")

    print(f"  {DIM}{'─' * 88}{RESET}")


def render_dashboard(
    all_results: list[CycleResult],
    provenance_engine: ProvenanceEngine,
    sensitivity_fw: CulturalSensitivityFramework,
    site_stats: dict,
    type_stats: dict,
    elapsed: float,
):
    print()
    print(f"{BOLD}{WHITE}{'═' * 92}{RESET}")
    print(f"{BOLD}{WHITE}  CULTURAL LOCATION EXPANSION — INTELLIGENCE DASHBOARD{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 92}{RESET}")
    print()

    # ── Provenance Summary ──
    total_claims = sum(r.total_claims for r in all_results)
    total_delivered = sum(r.claims_delivered for r in all_results)
    total_blocked = sum(r.claims_blocked for r in all_results)
    total_caveated = sum(r.claims_caveated for r in all_results)
    total_downgraded = sum(r.claims_downgraded for r in all_results)
    total_hard_fails = sum(r.hard_fails for r in all_results)

    print(f"  {BOLD}Provenance Gate Summary:{RESET}")
    print(f"    Total claims evaluated:  {provenance_engine.total_evaluated}")
    print(f"    Passed provenance gate:  {GREEN}{provenance_engine.total_passed}{RESET}")
    print(f"    Blocked (unverified):    {RED}{provenance_engine.total_blocked}{RESET}")
    prov_rate = provenance_engine.total_passed / max(1, provenance_engine.total_evaluated)
    print(f"    Pass rate:               {bar(prov_rate, 20)} {prov_rate * 100:.1f}%")
    print()

    # ── Delivery Breakdown ──
    print(f"  {BOLD}Claim Delivery Breakdown ({total_claims} total):{RESET}")
    deliver_pct = total_delivered / max(1, total_claims) * 100
    block_pct = total_blocked / max(1, total_claims) * 100
    caveat_pct = total_caveated / max(1, total_claims) * 100
    down_pct = total_downgraded / max(1, total_claims) * 100
    print(f"    {GREEN}Delivered:        {RESET}{bar(deliver_pct / 100, 20)}  {total_delivered:4d} ({deliver_pct:4.1f}%)")
    print(f"    {YELLOW}Framed w/ caveat: {RESET}{bar(caveat_pct / 100, 20)}  {total_caveated:4d} ({caveat_pct:4.1f}%)")
    print(f"    {DIM}Downgraded:       {RESET}{bar(down_pct / 100, 20)}  {total_downgraded:4d} ({down_pct:4.1f}%)")
    print(f"    {RED}Blocked:          {RESET}{bar(block_pct / 100, 20)}  {total_blocked:4d} ({block_pct:4.1f}%)")
    print()

    # ── Performance by Location Type ──
    print(f"  {BOLD}Performance by Location Type:{RESET}")
    print(f"    {'Type':26s} {'Sessions':>8s} {'Claims':>7s} {'Delivered':>9s} "
          f"{'Blocked':>8s} {'Spatial':>8s} {'Trust':>7s}")
    print(f"    {'─' * 76}")
    for lt in LocationType:
        ts = type_stats.get(lt, {})
        sessions = ts.get("sessions", 0)
        claims = ts.get("claims", 0)
        delivered = ts.get("delivered", 0)
        blocked = ts.get("blocked", 0)
        spatial = ts.get("spatial", 0.0)
        trust = ts.get("trust", 0.0)
        color = LOC_COLORS.get(lt, WHITE)
        icon = LOC_ICONS.get(lt, " ")
        print(f"    {color}{icon} {lt.value:24s}{RESET} {sessions:>8d} {claims:>7d} "
              f"{GREEN}{delivered:>9d}{RESET} {RED}{blocked:>8d}{RESET} "
              f"{spatial:>7.3f} {trust:>7.3f}")
    print()

    # ── Site-Level Detail ──
    print(f"  {BOLD}Site-Level Performance:{RESET}")
    print(f"    {'Site':24s} {'Type':16s} {'City':12s} {'Sess':>5s} {'Claims':>7s} "
          f"{'Del':>5s} {'Blk':>5s} {'Spatial':>8s} {'Trust':>7s}")
    print(f"    {'─' * 100}")
    for sid, ss in sorted(site_stats.items(), key=lambda x: -x[1].get("trust", 0)):
        name = ss["name"][:23]
        lt_str = ss["type"].value[:15]
        city = ss["city"][:11]
        color = LOC_COLORS.get(ss["type"], WHITE)
        print(f"    {color}{name:24s}{RESET} {lt_str:16s} {city:12s} "
              f"{ss['sessions']:>5d} {ss['claims']:>7d} "
              f"{GREEN}{ss['delivered']:>5d}{RESET} {RED}{ss['blocked']:>5d}{RESET} "
              f"{ss['spatial']:>7.3f} {ss['trust']:>7.3f}")
    print()

    # ── Sensitivity Report ──
    total_sens = sensitivity_fw.total_events
    print(f"  {BOLD}Cultural Sensitivity Report:{RESET}")
    print(f"    High/restricted sensitivity events: {MAGENTA}{total_sens}{RESET}")
    cycle_sens = sum(r.sensitivity_events for r in all_results)
    print(f"    Events surfaced across cycles:      {cycle_sens}")
    print()

    # ── Spatial Coherence ──
    avg_spatial = sum(r.spatial_coherence_avg for r in all_results) / max(1, len(all_results))
    print(f"  {BOLD}Spatial Coherence:{RESET}")
    print(f"    Average route coherence: {bar(avg_spatial, 20)} {avg_spatial:.3f}")
    print()

    # ── Trust ──
    avg_trust = sum(r.trust_avg for r in all_results) / max(1, len(all_results))
    print(f"  {BOLD}Trust Engine:{RESET}")
    print(f"    Average trust score: {bar(avg_trust, 20)} {avg_trust:.3f}")
    print()

    # ── Hard Fail Summary ──
    print(f"  {BOLD}Hard-Fail Audit (location history without provenance confidence):{RESET}")
    print(f"    Total hard fails: {total_hard_fails}  "
          f"{'→ ' + GREEN + 'ALL CLEAR' + RESET if total_hard_fails == 0 else '→ ' + BG_RED + WHITE + BOLD + 'VIOLATION' + RESET}")
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 92}{RESET}")
    print()


# ─────────────────────────────────────────────
# §12  MAIN LOOP — 30 CYCLES
# ─────────────────────────────────────────────

def run_engine():
    render_header()

    provenance = ProvenanceEngine(seed=42)
    trust = TrustEngine(seed=55)
    sensitivity = CulturalSensitivityFramework(seed=66)
    pipeline = ClaimDeliveryPipeline(provenance, trust, sensitivity)
    spatial = SpatialCoherenceEngine()
    adaptation = LocationAdaptationEngine(seed=77)
    sim = SimulationGenerator(seed=33)

    all_results: list[CycleResult] = []

    # Tracking structures
    site_stats: dict[str, dict] = {}
    type_stats: dict[LocationType, dict] = {lt: {
        "sessions": 0, "claims": 0, "delivered": 0, "blocked": 0,
        "spatial": 0.0, "trust": 0.0, "_spatial_n": 0, "_trust_n": 0,
    } for lt in LocationType}

    t0 = time.perf_counter()

    for cycle in range(NUM_CYCLES):
        notes = []
        hard_fails = 0
        hard_fail_details = []
        cycle_claims = 0
        cycle_delivered = 0
        cycle_blocked = 0
        cycle_caveated = 0
        cycle_downgraded = 0
        cycle_spatial = []
        cycle_trust = []
        cycle_sensitivity = 0

        # Run 2-4 sessions per cycle (different sites)
        n_sessions = sim.rng.randint(2, 4)
        for _ in range(n_sessions):
            session = sim.generate_session(cycle)
            site = session.site

            # Initialize site stats
            if site.site_id not in site_stats:
                site_stats[site.site_id] = {
                    "name": site.name, "type": site.location_type, "city": site.city,
                    "sessions": 0, "claims": 0, "delivered": 0, "blocked": 0,
                    "spatial": 0.0, "trust": 0.0, "_sp_n": 0, "_tr_n": 0,
                }
            site_stats[site.site_id]["sessions"] += 1
            type_stats[site.location_type]["sessions"] += 1

            # Process each stop
            for stop in session.stops:
                for claim in stop.claims:
                    # Full pipeline
                    pipeline.process_claim(claim, site)

                    # Post-delivery audit (defense-in-depth)
                    fail, reason = pipeline.post_delivery_audit(claim)
                    if fail:
                        hard_fails += 1
                        hard_fail_details.append(reason)

                    cycle_claims += 1
                    session.total_claims += 1

                    if claim.claim_status == ClaimStatus.DELIVERED:
                        cycle_delivered += 1
                        session.claims_delivered += 1
                        cycle_trust.append(claim.trust_score)
                    elif claim.claim_status == ClaimStatus.BLOCKED:
                        cycle_blocked += 1
                        session.claims_blocked += 1
                    elif claim.claim_status == ClaimStatus.FRAMED_WITH_CAVEAT:
                        cycle_caveated += 1
                        session.claims_caveated += 1
                        cycle_trust.append(claim.trust_score)
                    elif claim.claim_status == ClaimStatus.DOWNGRADED:
                        cycle_downgraded += 1
                        session.claims_downgraded += 1

                    if claim.sensitivity_flag in (SensitivityFlag.HIGH, SensitivityFlag.RESTRICTED):
                        cycle_sensitivity += 1
                        session.sensitivity_events += 1

                # Adapt stop narration
                adaptation.adapt_stop(stop, site)

            # Spatial coherence for session route
            route_wps = [stop.waypoint for stop in session.stops]
            distances = spatial.compute_distances(route_wps)
            coherence = spatial.score_coherence(distances)
            session.spatial_coherence = coherence
            session.total_distance_m = sum(distances)
            cycle_spatial.append(coherence)

            # Check transition caps
            violations = spatial.check_transition_cap(distances)
            if violations:
                notes.append(
                    f"spatial cap: {site.name} has {len(violations)} transition(s) "
                    f"> {MAX_TRANSITION_DISTANCE_M}m"
                )

            # Log notable sessions
            if session.claims_blocked > 3:
                notes.append(
                    f"high block rate: {site.name} — "
                    f"{session.claims_blocked}/{session.total_claims} claims blocked"
                )

            # Update stats
            site_stats[site.site_id]["claims"] += session.total_claims
            site_stats[site.site_id]["delivered"] += session.claims_delivered
            site_stats[site.site_id]["blocked"] += session.claims_blocked
            site_stats[site.site_id]["_sp_n"] += 1
            site_stats[site.site_id]["spatial"] = (
                (site_stats[site.site_id]["spatial"] * (site_stats[site.site_id]["_sp_n"] - 1) + coherence)
                / site_stats[site.site_id]["_sp_n"]
            )

            delivered_trusts = [c.trust_score for s in session.stops for c in s.claims
                                if c.claim_status in (ClaimStatus.DELIVERED, ClaimStatus.FRAMED_WITH_CAVEAT)]
            if delivered_trusts:
                avg_t = sum(delivered_trusts) / len(delivered_trusts)
                session.avg_trust = round(avg_t, 4)
                site_stats[site.site_id]["_tr_n"] += 1
                site_stats[site.site_id]["trust"] = (
                    (site_stats[site.site_id]["trust"] * (site_stats[site.site_id]["_tr_n"] - 1) + avg_t)
                    / site_stats[site.site_id]["_tr_n"]
                )

            type_stats[site.location_type]["claims"] += session.total_claims
            type_stats[site.location_type]["delivered"] += session.claims_delivered
            type_stats[site.location_type]["blocked"] += session.claims_blocked
            type_stats[site.location_type]["_spatial_n"] += 1
            type_stats[site.location_type]["spatial"] = (
                (type_stats[site.location_type]["spatial"] * (type_stats[site.location_type]["_spatial_n"] - 1) + coherence)
                / type_stats[site.location_type]["_spatial_n"]
            )
            if delivered_trusts:
                type_stats[site.location_type]["_trust_n"] += 1
                type_stats[site.location_type]["trust"] = (
                    (type_stats[site.location_type]["trust"] * (type_stats[site.location_type]["_trust_n"] - 1) + avg_t)
                    / type_stats[site.location_type]["_trust_n"]
                )

        # Cycle result
        avg_spatial = sum(cycle_spatial) / max(1, len(cycle_spatial))
        avg_trust = sum(cycle_trust) / max(1, len(cycle_trust))

        result = CycleResult(
            cycle=cycle,
            sessions_run=n_sessions,
            total_claims=cycle_claims,
            claims_delivered=cycle_delivered,
            claims_blocked=cycle_blocked,
            claims_caveated=cycle_caveated,
            claims_downgraded=cycle_downgraded,
            hard_fails=hard_fails,
            hard_fail_details=hard_fail_details,
            spatial_coherence_avg=round(avg_spatial, 4),
            trust_avg=round(avg_trust, 4),
            sensitivity_events=cycle_sensitivity,
            notes=notes,
        )
        all_results.append(result)
        render_cycle(result)

    elapsed = time.perf_counter() - t0

    render_dashboard(all_results, provenance, sensitivity, site_stats, type_stats, elapsed)


if __name__ == "__main__":
    run_engine()
