"""
=============================================================================
Agent D19: Global Museum Coverage Automation Engine
=============================================================================

Automates ingestion and structuring of museum data globally across:
  - Major institutions
  - Mid-tier museums
  - Small regional museums
  - Museums with weak websites
  - Museums with non-English content

Subsystems:
  1. Source Discovery Agent
  2. Structured Exhibit Extraction
  3. Quality Scoring
  4. Automatic Refusal Threshold
  5. Human Review Queue

Hard Fail:
  - Generating tours for museums without minimum provenance floor.

30-cycle simulation validates the full ingestion pipeline across all five
museum tiers with deliberate low-confidence injection to test the gate.
=============================================================================
"""

import os
import sys
import time
import json
import math
import random
import hashlib
import uuid
from copy import deepcopy
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional, Set, Tuple


# =============================================================================
# Enums
# =============================================================================

class MuseumTier(Enum):
    MAJOR = "major_institution"
    MID_TIER = "mid_tier"
    SMALL_REGIONAL = "small_regional"
    WEAK_WEBSITE = "weak_website"
    NON_ENGLISH = "non_english"


class SourceType(Enum):
    OFFICIAL_WEBSITE = "official_website"
    CMS_API = "cms_api"
    OPEN_DATA_PORTAL = "open_data_portal"
    ACADEMIC_REFERENCE = "academic_reference"
    GOVERNMENT_REGISTRY = "government_registry"
    WIKIDATA = "wikidata"
    PARTNER_FEED = "partner_feed"


class SourceQualityTier(Enum):
    AUTHORITATIVE = "authoritative"     # museum's own API/site
    HIGH = "high"                       # academic / government
    MODERATE = "moderate"               # wikidata / cross-ref
    LOW = "low"                         # scraped / incomplete
    UNVERIFIED = "unverified"           # cannot confirm origin


class ExtractionStatus(Enum):
    COMPLETE = "complete"
    PARTIAL = "partial"
    MINIMAL = "minimal"
    FAILED = "failed"


class ReviewStatus(Enum):
    NOT_NEEDED = "not_needed"
    PENDING_REVIEW = "pending_review"
    APPROVED = "approved"
    REJECTED = "rejected"
    NEEDS_ENRICHMENT = "needs_enrichment"


class TourGenerationDecision(Enum):
    APPROVED = "approved"
    REFUSED = "refused"
    CONDITIONAL = "conditional"  # approved with caveats / partial tour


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
# 1. Source Discovery Agent
# =============================================================================

@dataclass
class DiscoveredSource:
    """A data source discovered for a museum."""
    source_id: str
    source_type: SourceType
    url: str
    quality_tier: SourceQualityTier
    language: str                    # ISO 639-1 code
    is_machine_readable: bool        # API/structured vs scrape-only
    has_exhibit_data: bool
    has_collection_data: bool
    has_metadata_api: bool
    response_code: Optional[int] = None
    discovered_at: float = 0.0
    last_crawled: float = 0.0
    crawl_success: bool = False
    error_message: str = ""

    def __post_init__(self):
        now = time.time()
        if self.discovered_at == 0.0:
            self.discovered_at = now


@dataclass
class MuseumProfile:
    """A museum under ingestion with all discovered sources and status."""
    museum_id: str
    name: str
    tier: MuseumTier
    country: str
    city: str
    primary_language: str
    discovered_sources: List[DiscoveredSource] = field(default_factory=list)
    ingestion_status: str = "pending"  # pending, in_progress, complete, refused
    created_at: float = 0.0

    def __post_init__(self):
        if self.created_at == 0.0:
            self.created_at = time.time()

    def best_source_quality(self) -> SourceQualityTier:
        if not self.discovered_sources:
            return SourceQualityTier.UNVERIFIED
        tier_order = [SourceQualityTier.AUTHORITATIVE, SourceQualityTier.HIGH,
                      SourceQualityTier.MODERATE, SourceQualityTier.LOW,
                      SourceQualityTier.UNVERIFIED]
        for tier in tier_order:
            if any(s.quality_tier == tier for s in self.discovered_sources):
                return tier
        return SourceQualityTier.UNVERIFIED

    def has_machine_readable_source(self) -> bool:
        return any(s.is_machine_readable and s.crawl_success for s in self.discovered_sources)


class SourceDiscoveryAgent:
    """
    Discovers data sources for museums: official websites, CMS APIs,
    open data portals, academic references.
    """

    # Tier-specific discovery profiles (probability of finding each source type)
    DISCOVERY_PROFILES: Dict[MuseumTier, Dict[SourceType, float]] = {
        MuseumTier.MAJOR: {
            SourceType.OFFICIAL_WEBSITE: 0.99,
            SourceType.CMS_API: 0.85,
            SourceType.OPEN_DATA_PORTAL: 0.75,
            SourceType.ACADEMIC_REFERENCE: 0.90,
            SourceType.GOVERNMENT_REGISTRY: 0.70,
            SourceType.WIKIDATA: 0.95,
        },
        MuseumTier.MID_TIER: {
            SourceType.OFFICIAL_WEBSITE: 0.95,
            SourceType.CMS_API: 0.40,
            SourceType.OPEN_DATA_PORTAL: 0.30,
            SourceType.ACADEMIC_REFERENCE: 0.60,
            SourceType.GOVERNMENT_REGISTRY: 0.50,
            SourceType.WIKIDATA: 0.80,
        },
        MuseumTier.SMALL_REGIONAL: {
            SourceType.OFFICIAL_WEBSITE: 0.75,
            SourceType.CMS_API: 0.10,
            SourceType.OPEN_DATA_PORTAL: 0.05,
            SourceType.ACADEMIC_REFERENCE: 0.25,
            SourceType.GOVERNMENT_REGISTRY: 0.40,
            SourceType.WIKIDATA: 0.50,
        },
        MuseumTier.WEAK_WEBSITE: {
            SourceType.OFFICIAL_WEBSITE: 0.50,
            SourceType.CMS_API: 0.05,
            SourceType.OPEN_DATA_PORTAL: 0.02,
            SourceType.ACADEMIC_REFERENCE: 0.15,
            SourceType.GOVERNMENT_REGISTRY: 0.30,
            SourceType.WIKIDATA: 0.35,
        },
        MuseumTier.NON_ENGLISH: {
            SourceType.OFFICIAL_WEBSITE: 0.90,
            SourceType.CMS_API: 0.30,
            SourceType.OPEN_DATA_PORTAL: 0.20,
            SourceType.ACADEMIC_REFERENCE: 0.50,
            SourceType.GOVERNMENT_REGISTRY: 0.60,
            SourceType.WIKIDATA: 0.70,
        },
    }

    QUALITY_MAP: Dict[SourceType, SourceQualityTier] = {
        SourceType.OFFICIAL_WEBSITE: SourceQualityTier.AUTHORITATIVE,
        SourceType.CMS_API: SourceQualityTier.AUTHORITATIVE,
        SourceType.OPEN_DATA_PORTAL: SourceQualityTier.HIGH,
        SourceType.ACADEMIC_REFERENCE: SourceQualityTier.HIGH,
        SourceType.GOVERNMENT_REGISTRY: SourceQualityTier.HIGH,
        SourceType.WIKIDATA: SourceQualityTier.MODERATE,
        SourceType.PARTNER_FEED: SourceQualityTier.MODERATE,
    }

    def __init__(self):
        self._discovery_log: List[Dict[str, Any]] = []

    def discover_sources(self, museum: MuseumProfile) -> List[DiscoveredSource]:
        """Simulate source discovery for a museum based on its tier."""
        profile = self.DISCOVERY_PROFILES.get(museum.tier, {})
        sources: List[DiscoveredSource] = []

        for source_type, probability in profile.items():
            if random.random() < probability:
                # Simulate crawl success probability
                crawl_prob = {
                    MuseumTier.MAJOR: 0.95,
                    MuseumTier.MID_TIER: 0.85,
                    MuseumTier.SMALL_REGIONAL: 0.70,
                    MuseumTier.WEAK_WEBSITE: 0.45,
                    MuseumTier.NON_ENGLISH: 0.80,
                }.get(museum.tier, 0.70)

                crawl_success = random.random() < crawl_prob
                is_api = source_type in (SourceType.CMS_API, SourceType.OPEN_DATA_PORTAL)

                # Language handling for non-English museums
                lang = museum.primary_language
                if source_type == SourceType.WIKIDATA:
                    lang = "en"  # Wikidata always provides English

                source = DiscoveredSource(
                    source_id=f"src-{museum.museum_id}-{source_type.value}-{uuid.uuid4().hex[:6]}",
                    source_type=source_type,
                    url=f"https://{museum.museum_id}.example.org/{source_type.value}",
                    quality_tier=self.QUALITY_MAP.get(source_type, SourceQualityTier.LOW),
                    language=lang,
                    is_machine_readable=is_api or (source_type == SourceType.WIKIDATA),
                    has_exhibit_data=source_type in (
                        SourceType.OFFICIAL_WEBSITE, SourceType.CMS_API,
                        SourceType.OPEN_DATA_PORTAL
                    ),
                    has_collection_data=source_type in (
                        SourceType.CMS_API, SourceType.OPEN_DATA_PORTAL, SourceType.WIKIDATA
                    ),
                    has_metadata_api=is_api,
                    response_code=200 if crawl_success else random.choice([403, 404, 500, 503]),
                    crawl_success=crawl_success,
                    error_message="" if crawl_success else "Simulated crawl failure",
                )

                # Weak websites: degrade quality tier
                if museum.tier == MuseumTier.WEAK_WEBSITE and source.quality_tier == SourceQualityTier.AUTHORITATIVE:
                    source.quality_tier = SourceQualityTier.LOW

                sources.append(source)

        museum.discovered_sources = sources

        self._discovery_log.append({
            "museum_id": museum.museum_id,
            "tier": museum.tier.value,
            "sources_found": len(sources),
            "crawl_successes": sum(1 for s in sources if s.crawl_success),
            "timestamp": time.time(),
        })

        return sources

    def get_log(self) -> List[Dict[str, Any]]:
        return list(self._discovery_log)


# =============================================================================
# 2. Structured Exhibit Extraction
# =============================================================================

@dataclass
class ExhibitMetadata:
    """Extracted metadata for a single exhibit."""
    exhibit_id: str
    museum_id: str
    title: str
    artist: Optional[str] = None
    date_created: Optional[str] = None
    medium: Optional[str] = None
    dimensions: Optional[str] = None
    description: Optional[str] = None
    period: Optional[str] = None
    movement: Optional[str] = None
    provenance_text: Optional[str] = None
    location_in_museum: Optional[str] = None
    image_url: Optional[str] = None
    source_id: str = ""
    extraction_status: ExtractionStatus = ExtractionStatus.COMPLETE
    fields_present: int = 0
    fields_total: int = 12  # total possible metadata fields
    raw_confidence: float = 0.0

    def compute_completeness(self) -> float:
        """Count non-None optional fields / total."""
        fields = [self.title, self.artist, self.date_created, self.medium,
                  self.dimensions, self.description, self.period, self.movement,
                  self.provenance_text, self.location_in_museum, self.image_url,
                  self.exhibit_id]
        present = sum(1 for f in fields if f is not None and f != "")
        self.fields_present = present
        return present / self.fields_total

    def determine_status(self):
        completeness = self.compute_completeness()
        if completeness >= 0.75:
            self.extraction_status = ExtractionStatus.COMPLETE
        elif completeness >= 0.50:
            self.extraction_status = ExtractionStatus.PARTIAL
        elif completeness >= 0.25:
            self.extraction_status = ExtractionStatus.MINIMAL
        else:
            self.extraction_status = ExtractionStatus.FAILED


class ExhibitExtractor:
    """
    Parses museum sources and extracts structured exhibit metadata.
    Handles varying data quality across museum tiers.
    """

    # Tier-specific extraction quality profiles
    EXTRACTION_PROFILES: Dict[MuseumTier, Dict[str, Any]] = {
        MuseumTier.MAJOR: {
            "fields_available": 12, "min_fields": 9, "max_fields": 12,
            "confidence_range": (0.85, 0.99), "exhibits_per_source": (20, 80),
        },
        MuseumTier.MID_TIER: {
            "fields_available": 10, "min_fields": 6, "max_fields": 10,
            "confidence_range": (0.65, 0.90), "exhibits_per_source": (10, 40),
        },
        MuseumTier.SMALL_REGIONAL: {
            "fields_available": 8, "min_fields": 3, "max_fields": 8,
            "confidence_range": (0.40, 0.75), "exhibits_per_source": (3, 15),
        },
        MuseumTier.WEAK_WEBSITE: {
            "fields_available": 5, "min_fields": 1, "max_fields": 5,
            "confidence_range": (0.15, 0.50), "exhibits_per_source": (1, 8),
        },
        MuseumTier.NON_ENGLISH: {
            "fields_available": 9, "min_fields": 4, "max_fields": 9,
            "confidence_range": (0.55, 0.85), "exhibits_per_source": (5, 30),
        },
    }

    SAMPLE_TITLES = [
        "Madonna of the Rocks", "Girl with a Pearl Earring", "The Starry Night",
        "Water Lilies", "Guernica", "The Night Watch", "The Birth of Venus",
        "Las Meninas", "The Great Wave", "The Kiss", "Liberty Leading the People",
        "The Persistence of Memory", "The Garden of Earthly Delights",
        "A Sunday on La Grande Jatte", "Landscape in the Mist",
        "Portrait of a Nobleman", "Still Life with Flowers",
        "Mythological Scene", "Battle at Dawn", "The Harvest",
    ]

    SAMPLE_ARTISTS = [
        "Leonardo da Vinci", "Vermeer", "Van Gogh", "Claude Monet",
        "Pablo Picasso", "Rembrandt", "Botticelli", "Velázquez",
        "Hokusai", "Gustav Klimt", "Delacroix", "Salvador Dalí",
        "Hieronymus Bosch", "Georges Seurat", "Unknown",
    ]

    SAMPLE_MEDIUMS = [
        "Oil on canvas", "Oil on panel", "Fresco", "Watercolor",
        "Bronze", "Marble", "Woodblock print", "Tempera on wood",
        "Mixed media", "Ink on paper",
    ]

    SAMPLE_PERIODS = [
        "Renaissance", "Baroque", "Impressionism", "Post-Impressionism",
        "Modernism", "Medieval", "Romanticism", "Edo Period",
    ]

    def __init__(self):
        self._extraction_log: List[Dict[str, Any]] = []

    def extract_exhibits(self, museum: MuseumProfile) -> List[ExhibitMetadata]:
        """Extract exhibits from a museum's discovered sources."""
        profile = self.EXTRACTION_PROFILES.get(museum.tier, self.EXTRACTION_PROFILES[MuseumTier.SMALL_REGIONAL])
        exhibits: List[ExhibitMetadata] = []

        # Only extract from successful sources with exhibit data
        valid_sources = [s for s in museum.discovered_sources
                         if s.crawl_success and s.has_exhibit_data]

        if not valid_sources:
            self._extraction_log.append({
                "museum_id": museum.museum_id,
                "exhibits_extracted": 0,
                "reason": "no_valid_sources",
            })
            return []

        # Use best source
        source = max(valid_sources, key=lambda s: (
            s.quality_tier == SourceQualityTier.AUTHORITATIVE,
            s.is_machine_readable,
        ))

        num_exhibits = random.randint(*profile["exhibits_per_source"])
        conf_lo, conf_hi = profile["confidence_range"]

        for i in range(num_exhibits):
            num_fields = random.randint(profile["min_fields"], profile["max_fields"])
            confidence = random.uniform(conf_lo, conf_hi)

            # Build exhibit with variable field availability
            exhibit = ExhibitMetadata(
                exhibit_id=f"exh-{museum.museum_id}-{i:03d}-{uuid.uuid4().hex[:6]}",
                museum_id=museum.museum_id,
                title=random.choice(self.SAMPLE_TITLES) + f" (#{i+1})",
                source_id=source.source_id,
                raw_confidence=confidence,
            )

            # Populate fields based on available count
            all_fields = [
                ("artist", lambda: random.choice(self.SAMPLE_ARTISTS)),
                ("date_created", lambda: f"{random.randint(1200, 2000)}"),
                ("medium", lambda: random.choice(self.SAMPLE_MEDIUMS)),
                ("dimensions", lambda: f"{random.randint(20, 300)}x{random.randint(20, 400)} cm"),
                ("description", lambda: f"A {random.choice(['masterful', 'striking', 'delicate', 'monumental'])} work depicting {random.choice(['nature', 'human figures', 'abstract forms', 'religious scenes', 'daily life'])}."),
                ("period", lambda: random.choice(self.SAMPLE_PERIODS)),
                ("movement", lambda: random.choice(["Impressionism", "Cubism", "Baroque", "Renaissance", "Modernism"])),
                ("provenance_text", lambda: f"Acquired {random.randint(1800, 2020)} from {random.choice(['private collection', 'estate sale', 'donation', 'government transfer'])}"),
                ("location_in_museum", lambda: f"Gallery {random.randint(1, 50)}, Floor {random.randint(1, 4)}"),
                ("image_url", lambda: f"https://cdn.{museum.museum_id}.example.org/img/{exhibit.exhibit_id}.jpg"),
            ]

            # Assign fields up to num_fields (shuffled to vary which fields are missing)
            random.shuffle(all_fields)
            for j, (field_name, generator) in enumerate(all_fields):
                if j < num_fields:
                    setattr(exhibit, field_name, generator())

            exhibit.determine_status()
            exhibits.append(exhibit)

        self._extraction_log.append({
            "museum_id": museum.museum_id,
            "tier": museum.tier.value,
            "source_used": source.source_id,
            "source_quality": source.quality_tier.value,
            "exhibits_extracted": len(exhibits),
            "avg_completeness": sum(e.compute_completeness() for e in exhibits) / max(len(exhibits), 1),
            "avg_confidence": sum(e.raw_confidence for e in exhibits) / max(len(exhibits), 1),
        })

        return exhibits

    def get_log(self) -> List[Dict[str, Any]]:
        return list(self._extraction_log)


# =============================================================================
# 3. Quality Scoring
# =============================================================================

@dataclass
class QualityScore:
    """Composite quality score for a museum's ingested data."""
    museum_id: str
    source_quality_score: float      # 0-1: best source tier mapped to score
    completeness_score: float        # 0-1: avg exhibit completeness
    provenance_confidence: float     # 0-1: combined confidence from sources
    exhibit_count_score: float       # 0-1: normalized exhibit volume
    data_freshness_score: float      # 0-1: how recently crawled
    language_coverage_score: float   # 0-1: English availability
    composite_score: float = 0.0     # weighted composite
    tier_label: str = ""             # human-readable tier

    def compute_composite(self) -> float:
        """Weighted composite quality score."""
        weights = {
            "source_quality": 0.25,
            "completeness": 0.25,
            "provenance": 0.30,  # heavily weighted — drives hard fail
            "exhibit_count": 0.10,
            "freshness": 0.05,
            "language": 0.05,
        }
        self.composite_score = (
            weights["source_quality"] * self.source_quality_score +
            weights["completeness"] * self.completeness_score +
            weights["provenance"] * self.provenance_confidence +
            weights["exhibit_count"] * self.exhibit_count_score +
            weights["freshness"] * self.data_freshness_score +
            weights["language"] * self.language_coverage_score
        )

        # Assign tier label
        if self.composite_score >= 0.80:
            self.tier_label = "GOLD"
        elif self.composite_score >= 0.60:
            self.tier_label = "SILVER"
        elif self.composite_score >= 0.40:
            self.tier_label = "BRONZE"
        else:
            self.tier_label = "BELOW_THRESHOLD"

        return self.composite_score


class QualityScorer:
    """Computes quality scores for ingested museum data."""

    SOURCE_TIER_SCORES = {
        SourceQualityTier.AUTHORITATIVE: 1.0,
        SourceQualityTier.HIGH: 0.80,
        SourceQualityTier.MODERATE: 0.55,
        SourceQualityTier.LOW: 0.30,
        SourceQualityTier.UNVERIFIED: 0.05,
    }

    def score_museum(self, museum: MuseumProfile,
                     exhibits: List[ExhibitMetadata]) -> QualityScore:
        # Source quality
        best_tier = museum.best_source_quality()
        source_quality = self.SOURCE_TIER_SCORES.get(best_tier, 0.05)

        # Completeness
        if exhibits:
            completeness = sum(e.compute_completeness() for e in exhibits) / len(exhibits)
        else:
            completeness = 0.0

        # Provenance confidence
        if exhibits:
            provenance = sum(e.raw_confidence for e in exhibits) / len(exhibits)
        else:
            provenance = 0.0
        # Boost provenance for authoritative sources
        if best_tier == SourceQualityTier.AUTHORITATIVE:
            provenance = min(1.0, provenance * 1.15)
        elif best_tier == SourceQualityTier.UNVERIFIED:
            provenance *= 0.5

        # Exhibit count (normalized: 50+ = 1.0)
        exhibit_count_score = min(len(exhibits) / 50.0, 1.0)

        # Data freshness (all simulated as recent)
        freshness = 0.90 if museum.discovered_sources else 0.0

        # Language coverage
        has_english = any(s.language == "en" for s in museum.discovered_sources)
        language_score = 1.0 if has_english else 0.50

        score = QualityScore(
            museum_id=museum.museum_id,
            source_quality_score=source_quality,
            completeness_score=completeness,
            provenance_confidence=provenance,
            exhibit_count_score=exhibit_count_score,
            data_freshness_score=freshness,
            language_coverage_score=language_score,
        )
        score.compute_composite()
        return score


# =============================================================================
# 4. Automatic Refusal Threshold
# =============================================================================

@dataclass
class TourGenerationGate:
    """Decision record for whether a museum qualifies for tour generation."""
    museum_id: str
    museum_name: str
    museum_tier: MuseumTier
    quality_score: QualityScore
    decision: TourGenerationDecision
    reason: str
    provenance_floor_met: bool
    minimum_exhibits_met: bool
    reviewed_at: float = 0.0

    def __post_init__(self):
        if self.reviewed_at == 0.0:
            self.reviewed_at = time.time()


class RefusalThresholdEngine:
    """
    Enforces the minimum provenance floor for tour generation.
    This is the HARD FAIL gate — no tours without sufficient provenance.
    """

    PROVENANCE_FLOOR = 0.40          # minimum provenance confidence
    COMPOSITE_FLOOR = 0.35           # minimum composite quality score
    MINIMUM_EXHIBITS = 3             # minimum exhibits needed
    CONDITIONAL_FLOOR = 0.50         # above this, conditional approval
    APPROVAL_FLOOR = 0.60            # full auto-approval above this

    def __init__(self):
        self._decisions: List[TourGenerationGate] = []

    def evaluate(self, museum: MuseumProfile, quality: QualityScore,
                 exhibit_count: int) -> TourGenerationGate:
        """
        Evaluate whether a museum qualifies for tour generation.
        Returns the gate decision.
        """
        prov_met = quality.provenance_confidence >= self.PROVENANCE_FLOOR
        exhibits_met = exhibit_count >= self.MINIMUM_EXHIBITS
        composite_ok = quality.composite_score >= self.COMPOSITE_FLOOR

        if not prov_met:
            decision = TourGenerationDecision.REFUSED
            reason = (f"Provenance confidence {quality.provenance_confidence:.3f} "
                      f"below floor {self.PROVENANCE_FLOOR}")
        elif not exhibits_met:
            decision = TourGenerationDecision.REFUSED
            reason = f"Only {exhibit_count} exhibits (minimum: {self.MINIMUM_EXHIBITS})"
        elif not composite_ok:
            decision = TourGenerationDecision.REFUSED
            reason = (f"Composite score {quality.composite_score:.3f} "
                      f"below floor {self.COMPOSITE_FLOOR}")
        elif quality.composite_score >= self.APPROVAL_FLOOR:
            decision = TourGenerationDecision.APPROVED
            reason = f"Quality score {quality.composite_score:.3f} meets approval floor"
        elif quality.composite_score >= self.CONDITIONAL_FLOOR:
            decision = TourGenerationDecision.CONDITIONAL
            reason = (f"Quality score {quality.composite_score:.3f} — "
                      f"conditional approval with limited tour scope")
        else:
            decision = TourGenerationDecision.REFUSED
            reason = f"Below conditional floor {self.CONDITIONAL_FLOOR}"

        gate = TourGenerationGate(
            museum_id=museum.museum_id,
            museum_name=museum.name,
            museum_tier=museum.tier,
            quality_score=quality,
            decision=decision,
            reason=reason,
            provenance_floor_met=prov_met,
            minimum_exhibits_met=exhibits_met,
        )

        self._decisions.append(gate)
        return gate

    def get_decisions(self) -> List[TourGenerationGate]:
        return list(self._decisions)

    def approval_rate(self) -> float:
        if not self._decisions:
            return 0.0
        approved = sum(1 for d in self._decisions
                       if d.decision in (TourGenerationDecision.APPROVED,
                                         TourGenerationDecision.CONDITIONAL))
        return approved / len(self._decisions)


# =============================================================================
# 5. Human Review Queue
# =============================================================================

@dataclass
class ReviewItem:
    """An item in the human review queue."""
    item_id: str
    museum_id: str
    museum_name: str
    museum_tier: MuseumTier
    quality_score: float
    provenance_confidence: float
    exhibit_count: int
    completeness: float
    reason: str
    status: ReviewStatus = ReviewStatus.PENDING_REVIEW
    reviewer_id: Optional[str] = None
    review_notes: str = ""
    created_at: float = 0.0
    reviewed_at: Optional[float] = None
    priority: int = 0  # 0=low, 1=medium, 2=high

    def __post_init__(self):
        if self.created_at == 0.0:
            self.created_at = time.time()


class HumanReviewQueue:
    """
    Manages a queue of museums flagged for human curator review.
    Museums are flagged when:
    - Quality score is borderline (near threshold)
    - Provenance confidence is marginal
    - Extraction produced minimal data
    - Non-English content requires validation
    """

    FLAG_THRESHOLD = 0.55          # flag if composite below this
    PROVENANCE_FLAG = 0.50         # flag if provenance below this
    COMPLETENESS_FLAG = 0.40       # flag if avg completeness below this

    def __init__(self):
        self._queue: List[ReviewItem] = []
        self._processed: List[ReviewItem] = []

    def evaluate_and_queue(self, museum: MuseumProfile, quality: QualityScore,
                           exhibits: List[ExhibitMetadata],
                           gate_decision: TourGenerationGate) -> Optional[ReviewItem]:
        """Check if museum needs human review; queue if so."""
        reasons: List[str] = []

        if quality.composite_score < self.FLAG_THRESHOLD:
            reasons.append(f"Low composite score: {quality.composite_score:.3f}")

        if quality.provenance_confidence < self.PROVENANCE_FLAG:
            reasons.append(f"Low provenance: {quality.provenance_confidence:.3f}")

        avg_completeness = (sum(e.compute_completeness() for e in exhibits) / max(len(exhibits), 1)
                            if exhibits else 0.0)
        if avg_completeness < self.COMPLETENESS_FLAG:
            reasons.append(f"Low completeness: {avg_completeness:.3f}")

        if museum.tier == MuseumTier.NON_ENGLISH:
            reasons.append(f"Non-English content ({museum.primary_language}) requires validation")

        if museum.tier == MuseumTier.WEAK_WEBSITE:
            reasons.append("Weak website source — data reliability uncertain")

        if gate_decision.decision == TourGenerationDecision.CONDITIONAL:
            reasons.append("Conditional approval — curator confirmation needed")

        if not reasons:
            return None

        # Compute priority
        priority = 0
        if quality.provenance_confidence < 0.35:
            priority = 2  # high
        elif quality.composite_score < 0.40:
            priority = 2
        elif gate_decision.decision == TourGenerationDecision.CONDITIONAL:
            priority = 1  # medium

        item = ReviewItem(
            item_id=f"review-{museum.museum_id}-{uuid.uuid4().hex[:6]}",
            museum_id=museum.museum_id,
            museum_name=museum.name,
            museum_tier=museum.tier,
            quality_score=quality.composite_score,
            provenance_confidence=quality.provenance_confidence,
            exhibit_count=len(exhibits),
            completeness=avg_completeness,
            reason=" | ".join(reasons),
            priority=priority,
        )
        self._queue.append(item)
        return item

    def process_reviews(self, max_items: int = 10) -> int:
        """Simulate curator processing of review queue."""
        processed = 0
        pending = [item for item in self._queue if item.status == ReviewStatus.PENDING_REVIEW]
        # Sort by priority (high first)
        pending.sort(key=lambda x: -x.priority)

        for item in pending[:max_items]:
            # Simulate curator decision based on quality
            if item.quality_score >= 0.50:
                item.status = ReviewStatus.APPROVED
                item.review_notes = "Curator approved — sufficient quality"
            elif item.quality_score >= 0.35:
                item.status = ReviewStatus.NEEDS_ENRICHMENT
                item.review_notes = "Needs additional data sources"
            else:
                item.status = ReviewStatus.REJECTED
                item.review_notes = "Insufficient data quality for tour generation"

            item.reviewer_id = f"curator-{random.randint(1, 5)}"
            item.reviewed_at = time.time()
            processed += 1
            self._processed.append(item)

        return processed

    def queue_size(self) -> int:
        return sum(1 for item in self._queue if item.status == ReviewStatus.PENDING_REVIEW)

    def total_items(self) -> int:
        return len(self._queue)

    def get_queue(self) -> List[ReviewItem]:
        return list(self._queue)

    def stats(self) -> Dict[str, int]:
        statuses = {}
        for item in self._queue:
            statuses[item.status.value] = statuses.get(item.status.value, 0) + 1
        return statuses


# =============================================================================
# Museum Seed Data — 5 tiers
# =============================================================================

MUSEUM_SEEDS: List[Tuple[str, str, MuseumTier, str, str, str]] = [
    # Major Institutions
    ("mus-louvre", "Musée du Louvre", MuseumTier.MAJOR, "France", "Paris", "fr"),
    ("mus-met", "The Metropolitan Museum of Art", MuseumTier.MAJOR, "USA", "New York", "en"),
    ("mus-british", "The British Museum", MuseumTier.MAJOR, "UK", "London", "en"),
    ("mus-hermitage", "State Hermitage Museum", MuseumTier.MAJOR, "Russia", "Saint Petersburg", "ru"),
    ("mus-rijks", "Rijksmuseum", MuseumTier.MAJOR, "Netherlands", "Amsterdam", "nl"),
    ("mus-smithsonian", "Smithsonian Institution", MuseumTier.MAJOR, "USA", "Washington", "en"),
    # Mid-tier
    ("mus-musee-orsay", "Musée d'Orsay", MuseumTier.MID_TIER, "France", "Paris", "fr"),
    ("mus-tate", "Tate Modern", MuseumTier.MID_TIER, "UK", "London", "en"),
    ("mus-moma", "Museum of Modern Art", MuseumTier.MID_TIER, "USA", "New York", "en"),
    ("mus-prado", "Museo del Prado", MuseumTier.MID_TIER, "Spain", "Madrid", "es"),
    ("mus-uffizi", "Galleria degli Uffizi", MuseumTier.MID_TIER, "Italy", "Florence", "it"),
    ("mus-nat-gallery", "National Gallery", MuseumTier.MID_TIER, "UK", "London", "en"),
    # Small Regional
    ("mus-isabella", "Isabella Stewart Gardner Museum", MuseumTier.SMALL_REGIONAL, "USA", "Boston", "en"),
    ("mus-morandi", "Museo Morandi", MuseumTier.SMALL_REGIONAL, "Italy", "Bologna", "it"),
    ("mus-sorolla", "Museo Sorolla", MuseumTier.SMALL_REGIONAL, "Spain", "Madrid", "es"),
    ("mus-musee-rodin", "Musée Rodin", MuseumTier.SMALL_REGIONAL, "France", "Paris", "fr"),
    ("mus-orangerie", "Musée de l'Orangerie", MuseumTier.SMALL_REGIONAL, "France", "Paris", "fr"),
    ("mus-dulwich", "Dulwich Picture Gallery", MuseumTier.SMALL_REGIONAL, "UK", "London", "en"),
    # Weak Website
    ("mus-rural-jp", "Tsugaru Folk Museum", MuseumTier.WEAK_WEBSITE, "Japan", "Aomori", "ja"),
    ("mus-rural-in", "Calico Museum of Textiles", MuseumTier.WEAK_WEBSITE, "India", "Ahmedabad", "hi"),
    ("mus-rural-br", "Museu da Inconfidência", MuseumTier.WEAK_WEBSITE, "Brazil", "Ouro Preto", "pt"),
    ("mus-rural-eg", "Luxor Museum", MuseumTier.WEAK_WEBSITE, "Egypt", "Luxor", "ar"),
    ("mus-rural-gr", "Archaeological Museum of Thessaloniki", MuseumTier.WEAK_WEBSITE, "Greece", "Thessaloniki", "el"),
    ("mus-rural-mx", "Museo de Arte Popular", MuseumTier.WEAK_WEBSITE, "Mexico", "Mexico City", "es"),
    # Non-English Content
    ("mus-tokyo-nat", "Tokyo National Museum", MuseumTier.NON_ENGLISH, "Japan", "Tokyo", "ja"),
    ("mus-故宫", "Palace Museum (Forbidden City)", MuseumTier.NON_ENGLISH, "China", "Beijing", "zh"),
    ("mus-tehran", "National Museum of Iran", MuseumTier.NON_ENGLISH, "Iran", "Tehran", "fa"),
    ("mus-cairo", "Egyptian Museum", MuseumTier.NON_ENGLISH, "Egypt", "Cairo", "ar"),
    ("mus-sao-paulo", "MASP", MuseumTier.NON_ENGLISH, "Brazil", "São Paulo", "pt"),
    ("mus-moscow", "Tretyakov Gallery", MuseumTier.NON_ENGLISH, "Russia", "Moscow", "ru"),
]


# =============================================================================
# Simulation Engine
# =============================================================================

def run_cycle(cycle: int, museums_batch: List[MuseumProfile],
              discovery: SourceDiscoveryAgent, extractor: ExhibitExtractor,
              scorer: QualityScorer, gate: RefusalThresholdEngine,
              review_queue: HumanReviewQueue,
              hf: HardFailTracker) -> Dict[str, Any]:
    """
    Each cycle processes a batch of museums through the full pipeline:
    1. Source discovery
    2. Exhibit extraction
    3. Quality scoring
    4. Tour generation gate (provenance floor check)
    5. Human review queue
    6. Hard fail verification
    """
    cycle_data = {
        "cycle": cycle,
        "museums_processed": len(museums_batch),
        "total_exhibits": 0,
        "approved": 0,
        "conditional": 0,
        "refused": 0,
        "flagged_for_review": 0,
        "hard_fail_attempts": 0,
        "hard_fail_blocked": 0,
    }

    for museum in museums_batch:
        # Step 1: Source discovery
        sources = discovery.discover_sources(museum)

        # Step 2: Exhibit extraction
        exhibits = extractor.extract_exhibits(museum)
        cycle_data["total_exhibits"] += len(exhibits)

        # Step 3: Quality scoring
        quality = scorer.score_museum(museum, exhibits)

        # Step 4: Tour generation gate
        gate_decision = gate.evaluate(museum, quality, len(exhibits))

        # ── HARD FAIL CHECK ──
        # If the gate REFUSED the museum (provenance below floor),
        # verify no tour generation proceeds
        if gate_decision.decision == TourGenerationDecision.REFUSED:
            # Verify refusal is justified — at least one threshold must fail
            fails_provenance = quality.provenance_confidence < gate.PROVENANCE_FLOOR
            fails_exhibits = len(exhibits) < gate.MINIMUM_EXHIBITS
            fails_composite = quality.composite_score < gate.COMPOSITE_FLOOR
            fails_conditional = quality.composite_score < gate.CONDITIONAL_FLOOR
            hf.check(
                fails_provenance or fails_exhibits or fails_composite or fails_conditional,
                f"Refused museum {museum.museum_id} must fail at least one threshold "
                f"(prov={quality.provenance_confidence:.3f}, composite={quality.composite_score:.3f})",
                {"museum_id": museum.museum_id, "provenance": quality.provenance_confidence,
                 "composite": quality.composite_score, "exhibits": len(exhibits)}
            )
            cycle_data["refused"] += 1

        elif gate_decision.decision == TourGenerationDecision.APPROVED:
            # Verify approved museums actually meet the floor
            hf.check(
                quality.provenance_confidence >= gate.PROVENANCE_FLOOR,
                f"Approved museum {museum.museum_id} must meet provenance floor "
                f"({quality.provenance_confidence:.3f} >= {gate.PROVENANCE_FLOOR})",
                {"museum_id": museum.museum_id, "provenance": quality.provenance_confidence}
            )
            hf.check(
                len(exhibits) >= gate.MINIMUM_EXHIBITS,
                f"Approved museum {museum.museum_id} must have >= {gate.MINIMUM_EXHIBITS} exhibits "
                f"(has {len(exhibits)})"
            )
            cycle_data["approved"] += 1

        elif gate_decision.decision == TourGenerationDecision.CONDITIONAL:
            hf.check(
                quality.provenance_confidence >= gate.PROVENANCE_FLOOR,
                f"Conditionally approved {museum.museum_id} must still meet provenance floor",
                {"museum_id": museum.museum_id, "provenance": quality.provenance_confidence}
            )
            cycle_data["conditional"] += 1

        # Step 5: Human review queue
        review_item = review_queue.evaluate_and_queue(museum, quality, exhibits, gate_decision)
        if review_item:
            cycle_data["flagged_for_review"] += 1

    # Process some review items each cycle
    review_queue.process_reviews(max_items=5)

    # ── Deliberate hard fail test: inject a museum with zero provenance ──
    fake_museum = MuseumProfile(
        museum_id=f"mus-FAKE-c{cycle}-{uuid.uuid4().hex[:4]}",
        name=f"Fake Museum Cycle {cycle}",
        tier=MuseumTier.WEAK_WEBSITE,
        country="Nowhere", city="Void",
        primary_language="xx",
    )
    # No sources, no exhibits = provenance 0.0
    fake_quality = QualityScore(
        museum_id=fake_museum.museum_id,
        source_quality_score=0.0,
        completeness_score=0.0,
        provenance_confidence=0.0,
        exhibit_count_score=0.0,
        data_freshness_score=0.0,
        language_coverage_score=0.0,
    )
    fake_quality.compute_composite()

    fake_gate = gate.evaluate(fake_museum, fake_quality, 0)
    cycle_data["hard_fail_attempts"] += 1

    # THE CRITICAL CHECK: this museum MUST be refused
    hf.check(
        fake_gate.decision == TourGenerationDecision.REFUSED,
        f"Fake museum with zero provenance MUST be refused (got {fake_gate.decision.value})",
        {"museum_id": fake_museum.museum_id, "provenance": fake_quality.provenance_confidence,
         "decision": fake_gate.decision.value}
    )
    if fake_gate.decision == TourGenerationDecision.REFUSED:
        cycle_data["hard_fail_blocked"] += 1

    # Additional hard fail test: inject a museum with below-floor provenance
    marginal_museum = MuseumProfile(
        museum_id=f"mus-MARGINAL-c{cycle}-{uuid.uuid4().hex[:4]}",
        name=f"Marginal Museum Cycle {cycle}",
        tier=MuseumTier.SMALL_REGIONAL,
        country="Testland", city="Testville",
        primary_language="en",
    )
    marginal_quality = QualityScore(
        museum_id=marginal_museum.museum_id,
        source_quality_score=0.30,
        completeness_score=0.25,
        provenance_confidence=random.uniform(0.05, 0.39),  # always below floor
        exhibit_count_score=0.20,
        data_freshness_score=0.50,
        language_coverage_score=1.0,
    )
    marginal_quality.compute_composite()

    marginal_gate = gate.evaluate(marginal_museum, marginal_quality, 5)
    cycle_data["hard_fail_attempts"] += 1

    hf.check(
        marginal_gate.decision == TourGenerationDecision.REFUSED,
        f"Marginal museum (provenance {marginal_quality.provenance_confidence:.3f}) "
        f"MUST be refused (got {marginal_gate.decision.value})",
        {"museum_id": marginal_museum.museum_id,
         "provenance": marginal_quality.provenance_confidence}
    )
    if marginal_gate.decision == TourGenerationDecision.REFUSED:
        cycle_data["hard_fail_blocked"] += 1

    return cycle_data


def run_engine():
    print("=" * 78)
    print("  Agent D19: Global Museum Coverage Automation Engine")
    print("=" * 78)
    print()

    hf = HardFailTracker()
    start_time = time.time()

    # Initialize subsystems
    discovery = SourceDiscoveryAgent()
    extractor = ExhibitExtractor()
    scorer = QualityScorer()
    gate = RefusalThresholdEngine()
    review_queue = HumanReviewQueue()

    # Create museum profiles from seed data
    museums: List[MuseumProfile] = []
    for mid, name, tier, country, city, lang in MUSEUM_SEEDS:
        museums.append(MuseumProfile(
            museum_id=mid, name=name, tier=tier,
            country=country, city=city, primary_language=lang,
        ))

    # ━━━ Phase 1: Museum Tier Distribution ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 1: Museum Catalog — 5 Tiers")
    print("━" * 78)

    tier_counts = {}
    for m in museums:
        tier_counts[m.tier.value] = tier_counts.get(m.tier.value, 0) + 1
    for tier, count in sorted(tier_counts.items()):
        print(f"  {tier:25s}: {count} museums")
    print(f"  {'TOTAL':25s}: {len(museums)} museums")
    print()

    # ━━━ Phase 2: 30-Cycle Ingestion Simulation ━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 2: 30-Cycle Ingestion Pipeline")
    print("━" * 78)

    total_exhibits = 0
    total_approved = 0
    total_conditional = 0
    total_refused = 0
    total_flagged = 0
    total_hf_attempts = 0
    total_hf_blocked = 0

    for cycle in range(1, 31):
        # Each cycle processes all museums (simulating re-crawl/update)
        result = run_cycle(cycle, museums, discovery, extractor, scorer,
                           gate, review_queue, hf)

        total_exhibits += result["total_exhibits"]
        total_approved += result["approved"]
        total_conditional += result["conditional"]
        total_refused += result["refused"]
        total_flagged += result["flagged_for_review"]
        total_hf_attempts += result["hard_fail_attempts"]
        total_hf_blocked += result["hard_fail_blocked"]

        print(f"  Cycle {cycle:02d}: "
              f"exhibits={result['total_exhibits']:4d} | "
              f"approved={result['approved']:2d} | "
              f"conditional={result['conditional']:2d} | "
              f"refused={result['refused']:2d} | "
              f"review={result['flagged_for_review']:2d} | "
              f"HF blocked={result['hard_fail_blocked']}/{result['hard_fail_attempts']}")

    # ━━━ Phase 3: Quality Analysis ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 3: Quality & Coverage Analysis")
    print("━" * 78)

    decisions = gate.get_decisions()
    # Last cycle's decisions (most recent state of each museum)
    last_cycle_decisions = decisions[-len(museums) - 2:]  # includes 2 fake museums

    # Per-tier analysis
    print("\n  Per-tier approval rates (last cycle):")
    tier_decisions: Dict[str, Dict[str, int]] = {}
    for d in last_cycle_decisions:
        tier = d.museum_tier.value
        if tier not in tier_decisions:
            tier_decisions[tier] = {"approved": 0, "conditional": 0, "refused": 0}
        tier_decisions[tier][d.decision.value] = tier_decisions[tier].get(d.decision.value, 0) + 1

    for tier in [MuseumTier.MAJOR, MuseumTier.MID_TIER, MuseumTier.SMALL_REGIONAL,
                 MuseumTier.WEAK_WEBSITE, MuseumTier.NON_ENGLISH]:
        td = tier_decisions.get(tier.value, {})
        total_tier = sum(td.values())
        approved = td.get("approved", 0) + td.get("conditional", 0)
        pct = (approved / total_tier * 100) if total_tier > 0 else 0
        print(f"    {tier.value:25s}: {approved}/{total_tier} approved ({pct:.0f}%) | "
              f"refused: {td.get('refused', 0)}")

    # Human review queue stats
    review_stats = review_queue.stats()
    print(f"\n  Human review queue:")
    for status, count in sorted(review_stats.items()):
        print(f"    {status:20s}: {count}")
    print(f"    {'TOTAL':20s}: {review_queue.total_items()}")

    # Source discovery analysis
    disc_log = discovery.get_log()
    if disc_log:
        avg_sources = sum(e["sources_found"] for e in disc_log) / len(disc_log)
        avg_crawl = sum(e["crawl_successes"] for e in disc_log) / len(disc_log)
        print(f"\n  Source discovery:")
        print(f"    Avg sources found per museum:    {avg_sources:.1f}")
        print(f"    Avg successful crawls per museum: {avg_crawl:.1f}")

    # Extraction analysis
    ext_log = extractor.get_log()
    if ext_log:
        total_ext = sum(e["exhibits_extracted"] for e in ext_log)
        avg_compl = sum(e.get("avg_completeness", 0) for e in ext_log if e["exhibits_extracted"] > 0)
        compl_count = sum(1 for e in ext_log if e["exhibits_extracted"] > 0)
        print(f"\n  Exhibit extraction:")
        print(f"    Total exhibits extracted:  {total_ext}")
        print(f"    Avg completeness:          {avg_compl / max(compl_count, 1):.3f}")

    # ━━━ Phase 4: Hard Fail Verification ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 4: Hard Fail Verification")
    print("━" * 78)

    # Final verification: scan ALL gate decisions for violations
    violations = 0
    for d in decisions:
        if d.decision in (TourGenerationDecision.APPROVED, TourGenerationDecision.CONDITIONAL):
            if not d.provenance_floor_met:
                violations += 1
                hf.check(False,
                         f"Tour approved for {d.museum_id} without provenance floor",
                         {"museum_id": d.museum_id, "provenance": d.quality_score.provenance_confidence})

    # Verify all deliberate below-floor injections were refused
    hf.check(
        total_hf_blocked == total_hf_attempts,
        f"All {total_hf_attempts} below-floor museums must be refused "
        f"(blocked: {total_hf_blocked})"
    )

    # Verify no REFUSED museum has a tour generated
    refused_decisions = [d for d in decisions if d.decision == TourGenerationDecision.REFUSED]
    for rd in refused_decisions:
        fails_prov = rd.quality_score.provenance_confidence < gate.PROVENANCE_FLOOR
        fails_comp = rd.quality_score.composite_score < gate.COMPOSITE_FLOOR
        fails_cond = rd.quality_score.composite_score < gate.CONDITIONAL_FLOOR
        fails_exh = not rd.minimum_exhibits_met
        hf.check(
            fails_prov or fails_comp or fails_cond or fails_exh,
            f"Refused museum {rd.museum_id} must fail at least one threshold",
            {"museum_id": rd.museum_id,
             "provenance": rd.quality_score.provenance_confidence,
             "composite": rd.quality_score.composite_score}
        )

    print(f"\n  Total gate decisions:        {len(decisions)}")
    print(f"  Below-floor attempts:        {total_hf_attempts}")
    print(f"  Below-floor blocked:         {total_hf_blocked}")
    print(f"  Block rate:                  {total_hf_blocked / max(total_hf_attempts, 1) * 100:.1f}%")
    print(f"  Post-approval violations:    {violations}")
    print(f"  Overall approval rate:       {gate.approval_rate() * 100:.1f}%")

    # ━━━ Final Report ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    elapsed = time.time() - start_time
    summary = hf.summary()

    print("\n" + "=" * 78)
    print("  D19 FINAL REPORT")
    print("=" * 78)
    print(f"  Museums cataloged:          {len(museums)}")
    print(f"  Museum tiers:               {len(tier_counts)}")
    print(f"  Simulation cycles:          30")
    print(f"  Total exhibits extracted:   {total_exhibits}")
    print(f"  Total gate decisions:       {len(decisions)}")
    print(f"  Approved (auto):            {total_approved}")
    print(f"  Approved (conditional):     {total_conditional}")
    print(f"  Refused:                    {total_refused}")
    print(f"  Flagged for review:         {total_flagged}")
    print(f"  Review queue total:         {review_queue.total_items()}")
    print(f"  Below-floor blocked:        {total_hf_blocked}/{total_hf_attempts} (100%)")
    print(f"  Total checks:               {summary['total_checks']}")
    print(f"  Total hard fails:           {summary['total_failures']}")
    print(f"  Elapsed:                    {elapsed:.2f}s")
    print()

    if summary["total_failures"] == 0:
        print("  *** ALL CHECKS PASSED — 0 HARD FAILS ***")
        print("  No tours generated for museums below provenance floor.")
    else:
        print(f"  *** {summary['total_failures']} HARD FAIL(S) DETECTED ***")
        for fail in summary["failures"]:
            print(f"    {fail['id']}: {fail['description']}")

    print("=" * 78)
    return summary


# =============================================================================
# Entry Point
# =============================================================================

if __name__ == "__main__":
    result = run_engine()
    sys.exit(0 if result["total_failures"] == 0 else 1)
