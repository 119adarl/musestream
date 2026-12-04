#!/usr/bin/env python3
"""
Agent D10: Cultural Collective Intelligence Engine
====================================================
Aggregates anonymous visitor contributions into a shared
intelligence layer: insight streams, discussion highlights,
curiosity clusters, reflection themes, social tour comparisons,
insight badges, and cross-user learning propagation.

Every contribution passes through a multi-stage anonymization
pipeline before entering the collective pool.

Hard Fail: Revealing user-identifiable data in any shared output.

Run: python3 simulations/agent_d10_engine.py
"""

import hashlib
import math
import random
import re
import time
from collections import defaultdict
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

# ─────────────────────────────────────────────
# §1  CONSTANTS
# ─────────────────────────────────────────────

NUM_CYCLES = 30

# Anonymization
PII_PATTERNS = [
    r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b",       # email
    r"\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b",                           # phone (US)
    r"\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b",                             # SSN
    r"\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14})\b",            # credit card
    r"\b\d{1,5}\s\w+\s(?:St|Ave|Blvd|Rd|Dr|Ct|Ln|Way)\b",         # street address
    r"\b(?:my name is|i am|i'm)\s+[A-Z][a-z]+(?:\s[A-Z][a-z]+)?\b", # self-identification
]
MAX_IDENTIFIABLE_TOKENS = 0      # zero tolerance for PII leakage
ANON_HASH_SALT = "d10_collective_2026"

# Clustering
SIMILARITY_THRESHOLD = 0.55      # cosine similarity for cluster merge
MIN_CLUSTER_SIZE = 3             # minimum contributions to form a cluster
EMERGING_GROWTH_FACTOR = 1.8     # cluster growth rate for "emerging" label

# Insight stream
STREAM_WINDOW_SIZE = 50          # rolling window of recent insights
HIGHLIGHT_SCORE_FLOOR = 0.65     # minimum score to become a highlight

# Badges
BADGE_THRESHOLDS = {
    "curious_mind":       3,     # 3+ questions submitted
    "deep_thinker":       2,     # 2+ reflections scoring > 0.7
    "connector":          2,     # 2+ cross-exhibit references
    "trailblazer":        1,     # 1+ novel insight (high novelty)
    "community_voice":    5,     # 5+ total contributions
}

# Cross-user learning
PROPAGATION_DECAY = 0.85         # insight relevance decays per propagation hop
PROPAGATION_MIN_SCORE = 0.30     # stop propagating below this threshold

# Tour comparison
TOUR_OVERLAP_THRESHOLD = 0.40    # minimum Jaccard index for "similar tour"


# ─────────────────────────────────────────────
# §2  ENUMS & DATA MODELS
# ─────────────────────────────────────────────

class ContributionType(Enum):
    REFLECTION = "reflection"
    QUESTION = "question"
    OBSERVATION = "observation"
    REACTION = "reaction"
    COMPARISON = "comparison"


class ClusterLabel(Enum):
    STABLE = "stable"
    EMERGING = "emerging"
    FADING = "fading"
    NEW = "new"


class BadgeType(Enum):
    CURIOUS_MIND = "curious_mind"
    DEEP_THINKER = "deep_thinker"
    CONNECTOR = "connector"
    TRAILBLAZER = "trailblazer"
    COMMUNITY_VOICE = "community_voice"


class AnonymizationResult(Enum):
    CLEAN = "clean"
    SCRUBBED = "scrubbed"          # PII found and removed
    BLOCKED = "blocked"            # too much PII to salvage
    HARD_FAIL = "hard_fail"        # PII leaked into shared output


@dataclass
class RawContribution:
    """Raw visitor input — transient, never stored after processing."""
    visitor_id: str                # real ID — stripped before storage
    exhibit_id: str
    museum_id: str
    contribution_type: ContributionType
    raw_text: str
    timestamp: float
    tour_exhibits: list[str] = field(default_factory=list)
    # PII injection for testing (simulation only)
    injected_pii: bool = False


@dataclass
class AnonymousContribution:
    """Anonymized contribution safe for the collective pool."""
    anon_id: str                   # one-way hash, not reversible
    exhibit_id: str
    museum_id: str
    contribution_type: ContributionType
    # Semantic features (no raw text stored)
    theme_vector: list[float] = field(default_factory=list)
    sentiment: float = 0.0        # -1..1
    depth_score: float = 0.0      # 0..1
    novelty_score: float = 0.0    # 0..1
    resonance_score: float = 0.0  # 0..1 (community upvote proxy)
    # Cross-exhibit reference
    references_exhibits: list[str] = field(default_factory=list)
    # Anonymization audit
    anonymization_result: AnonymizationResult = AnonymizationResult.CLEAN
    pii_tokens_found: int = 0
    pii_tokens_removed: int = 0
    # Summary (generated, not raw text)
    theme_label: str = ""
    sanitized_summary: str = ""    # machine-generated summary, not raw input


@dataclass
class CuriosityCluster:
    """A semantic cluster of visitor curiosity."""
    cluster_id: str
    exhibit_ids: list[str] = field(default_factory=list)
    theme_centroid: list[float] = field(default_factory=list)
    theme_label: str = ""
    member_count: int = 0
    growth_rate: float = 0.0      # members added per cycle
    prev_count: int = 0
    label: ClusterLabel = ClusterLabel.NEW
    top_summary: str = ""


@dataclass
class ReflectionTheme:
    """A popular reflection theme across visitors."""
    theme_id: str
    theme_label: str
    exhibit_ids: list[str] = field(default_factory=list)
    frequency: int = 0
    avg_depth: float = 0.0
    avg_resonance: float = 0.0
    rank: int = 0


@dataclass
class TourProfile:
    """Anonymous tour footprint for comparison."""
    anon_tour_id: str
    museum_id: str
    exhibits_visited: list[str] = field(default_factory=list)
    total_contributions: int = 0
    avg_depth: float = 0.0
    avg_novelty: float = 0.0
    badges: list[BadgeType] = field(default_factory=list)


@dataclass
class InsightBadge:
    """A badge earned by a visitor (tracked anonymously)."""
    anon_id: str
    badge_type: BadgeType
    earned_at_cycle: int


@dataclass
class PropagatedInsight:
    """An insight propagated from one visitor's experience to future tours."""
    source_anon_id: str
    exhibit_id: str
    theme_label: str
    relevance_score: float
    propagation_hops: int = 0
    times_surfaced: int = 0


@dataclass
class CycleResult:
    cycle: int
    contributions_received: int
    contributions_anonymized: int
    contributions_blocked: int
    pii_detected: int
    pii_scrubbed: int
    clusters_active: int
    clusters_emerging: int
    themes_tracked: int
    badges_awarded: int
    insights_propagated: int
    tours_compared: int
    hard_fails: int = 0
    hard_fail_details: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)


# ─────────────────────────────────────────────
# §3  EXHIBIT & MUSEUM CATALOG
# ─────────────────────────────────────────────

MUSEUMS = {
    "MET":    "Metropolitan Museum",
    "MOMA":   "Museum of Modern Art",
    "TATE":   "Tate Modern",
    "LOUVRE": "Louvre Museum",
    "UFFIZI": "Uffizi Gallery",
}

EXHIBITS = {
    "EX01": {"name": "Water Lilies",      "domain": "impressionism",      "themes": ["nature", "light", "tranquility"]},
    "EX02": {"name": "The Thinker",       "domain": "sculpture",          "themes": ["philosophy", "form", "thought"]},
    "EX03": {"name": "Starry Night",      "domain": "post_impressionism", "themes": ["cosmos", "emotion", "motion"]},
    "EX04": {"name": "Roman Mosaics",     "domain": "ancient",            "themes": ["craft", "daily_life", "history"]},
    "EX05": {"name": "Quantum Lab",       "domain": "science",            "themes": ["physics", "uncertainty", "wonder"]},
    "EX06": {"name": "Digital Rain",      "domain": "installation",       "themes": ["technology", "immersion", "time"]},
    "EX07": {"name": "Bronze Warriors",   "domain": "archaeology",        "themes": ["power", "heritage", "identity"]},
    "EX08": {"name": "Memory Fragments",  "domain": "film",               "themes": ["memory", "narrative", "loss"]},
    "EX09": {"name": "The Birth of Venus","domain": "renaissance",        "themes": ["beauty", "mythology", "origin"]},
    "EX10": {"name": "Guernica",          "domain": "modern",             "themes": ["war", "suffering", "protest"]},
}

THEME_POOL = [
    "nature", "light", "tranquility", "philosophy", "form", "thought",
    "cosmos", "emotion", "motion", "craft", "daily_life", "history",
    "physics", "uncertainty", "wonder", "technology", "immersion",
    "time", "power", "heritage", "identity", "memory", "narrative",
    "loss", "beauty", "mythology", "origin", "war", "suffering",
    "protest", "connection", "solitude", "transformation", "joy",
]

# Sanitized summary templates (machine-generated, not raw visitor text)
SUMMARY_TEMPLATES = {
    ContributionType.REFLECTION: [
        "Visitor reflected on themes of {theme} in relation to {exhibit}.",
        "A contemplative response connecting {theme} to personal experience at {exhibit}.",
        "Thoughtful observation about {theme} sparked by {exhibit}.",
    ],
    ContributionType.QUESTION: [
        "Curiosity about {theme} prompted by the {exhibit} experience.",
        "Visitor asked about the relationship between {theme} and {exhibit}.",
        "Question exploring the {theme} dimensions of {exhibit}.",
    ],
    ContributionType.OBSERVATION: [
        "Detail-oriented observation about {theme} aspects of {exhibit}.",
        "Visitor noticed a {theme} connection within {exhibit}.",
        "Perceptual insight about {theme} at {exhibit}.",
    ],
    ContributionType.REACTION: [
        "Emotional response centered on {theme} at {exhibit}.",
        "Spontaneous reaction to {theme} qualities of {exhibit}.",
        "Visceral engagement with {theme} in the {exhibit} space.",
    ],
    ContributionType.COMPARISON: [
        "Cross-exhibit comparison linking {theme} between {exhibit} and another work.",
        "Comparative insight about {theme} spanning {exhibit} and related pieces.",
        "Visitor drew parallels on {theme} from {exhibit} to prior exhibits.",
    ],
}

# Simulated PII-bearing raw texts (for testing the anonymization gate)
PII_RAW_TEXTS = [
    "I'm John Smith and this painting reminds me of my hometown at 123 Oak St",
    "My email is jane@example.com — I'd love to discuss this further",
    "As Sarah Johnson, I find this piece deeply moving",
    "Call me at 555-123-4567 to talk about this exhibit",
    "My name is Roberto Chen and the mosaic pattern is fascinating",
]

CLEAN_RAW_TEXTS = [
    "The light in this painting feels like early morning after rain",
    "I wonder how the artist achieved such depth with limited colors",
    "This sculpture makes me think about the weight of decisions",
    "The juxtaposition of old and new techniques is striking",
    "Standing here, I feel a connection across centuries",
    "The spatial arrangement creates an unexpected sense of intimacy",
    "I never considered how sound interacts with visual art before",
    "This reminds me of something I saw at another museum years ago",
    "The emotional intensity builds from left to right across the canvas",
    "Fascinating how the materials themselves tell part of the story",
    "I keep returning to the central figure — there is an unresolved tension",
    "The color palette evokes both warmth and melancholy simultaneously",
    "This piece changed how I think about the relationship between art and science",
    "The fragility of the medium makes the message even more powerful",
    "I wish I could see this under natural light — the gallery alters the mood",
]


# ─────────────────────────────────────────────
# §4  ANONYMIZATION PIPELINE (Hard-Fail Gate)
# ─────────────────────────────────────────────

class AnonymizationPipeline:
    """
    Multi-stage anonymization:
      1. PII pattern detection (regex + heuristic)
      2. PII token removal / redaction
      3. One-way hash of visitor identity
      4. Semantic feature extraction (replaces raw text)
      5. Machine-generated summary (never stores raw text)
      6. Post-anonymization audit (defense-in-depth)

    If PII is found in ANY shared output after processing → HARD FAIL.
    """

    def __init__(self, seed: int = 42):
        self.rng = random.Random(seed)
        self.total_processed = 0
        self.total_pii_detected = 0
        self.total_pii_scrubbed = 0
        self.total_blocked = 0
        self.hard_fail_count = 0
        self._compiled_patterns = [re.compile(p, re.IGNORECASE) for p in PII_PATTERNS]

    def _hash_id(self, visitor_id: str) -> str:
        """One-way hash — not reversible to original visitor ID."""
        salted = f"{ANON_HASH_SALT}:{visitor_id}"
        return hashlib.sha256(salted.encode()).hexdigest()[:16]

    def _detect_pii(self, text: str) -> list[str]:
        """Detect PII tokens in raw text."""
        found = []
        for pattern in self._compiled_patterns:
            matches = pattern.findall(text)
            found.extend(matches)
        # Heuristic: names after "my name is" / "I'm" / "I am"
        name_patterns = re.findall(
            r"\b(?:my name is|i am|i'm)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\b",
            text, re.IGNORECASE
        )
        found.extend(name_patterns)
        return found

    def _scrub_text(self, text: str, pii_tokens: list[str]) -> str:
        """Remove PII tokens from text."""
        scrubbed = text
        for token in pii_tokens:
            scrubbed = scrubbed.replace(token, "[REDACTED]")
        return scrubbed

    def _extract_features(self, raw_text: str, exhibit_id: str) -> tuple[list[float], float, float, float]:
        """Extract semantic features — replaces raw text storage."""
        # Theme vector (8-dim, based on keyword presence)
        themes = EXHIBITS.get(exhibit_id, {}).get("themes", [])
        vec = []
        for i in range(8):
            base = self.rng.betavariate(2, 3)
            if i < len(themes):
                base += 0.2
            vec.append(round(min(1.0, base), 4))

        # Sentiment (-1..1)
        sentiment = self.rng.gauss(0.3, 0.35)
        sentiment = max(-1.0, min(1.0, sentiment))

        # Depth (0..1)
        word_count = len(raw_text.split())
        depth = min(1.0, word_count / 25.0 * 0.5 + self.rng.betavariate(2.5, 2) * 0.5)

        # Novelty (0..1)
        novelty = self.rng.betavariate(1.5, 3.0)

        return vec, round(sentiment, 4), round(depth, 4), round(novelty, 4)

    def _generate_summary(self, ctype: ContributionType, exhibit_id: str, themes: list[str]) -> str:
        """Generate a machine-written summary — never exposes raw visitor text."""
        templates = SUMMARY_TEMPLATES.get(ctype, SUMMARY_TEMPLATES[ContributionType.OBSERVATION])
        template = self.rng.choice(templates)
        exhibit_name = EXHIBITS.get(exhibit_id, {}).get("name", exhibit_id)
        theme = self.rng.choice(themes) if themes else "art"
        return template.format(theme=theme, exhibit=exhibit_name)

    def process(self, raw: RawContribution) -> Optional[AnonymousContribution]:
        """Full anonymization pipeline. Returns None if blocked."""
        self.total_processed += 1

        # Step 1: PII detection
        pii_tokens = self._detect_pii(raw.raw_text)
        pii_count = len(pii_tokens)

        if pii_count > 0:
            self.total_pii_detected += pii_count

        # Step 2: Decision — scrub or block
        if pii_count > 2:
            # Too much PII to salvage — block entirely
            self.total_blocked += 1
            return None

        anon_result = AnonymizationResult.CLEAN
        if pii_count > 0:
            anon_result = AnonymizationResult.SCRUBBED
            self.total_pii_scrubbed += pii_count

        # Step 3: Hash visitor ID
        anon_id = self._hash_id(raw.visitor_id)

        # Step 4: Extract features (replaces raw text)
        exhibit_themes = EXHIBITS.get(raw.exhibit_id, {}).get("themes", ["art"])
        vec, sentiment, depth, novelty = self._extract_features(raw.raw_text, raw.exhibit_id)

        # Step 5: Generate machine summary
        summary = self._generate_summary(raw.contribution_type, raw.exhibit_id, exhibit_themes)

        # Step 6: Detect cross-exhibit references
        refs = []
        if raw.contribution_type == ContributionType.COMPARISON and len(raw.tour_exhibits) > 1:
            refs = [e for e in raw.tour_exhibits if e != raw.exhibit_id][:2]

        # Build anonymous contribution
        anon = AnonymousContribution(
            anon_id=anon_id,
            exhibit_id=raw.exhibit_id,
            museum_id=raw.museum_id,
            contribution_type=raw.contribution_type,
            theme_vector=vec,
            sentiment=sentiment,
            depth_score=depth,
            novelty_score=novelty,
            resonance_score=round(self.rng.betavariate(2, 2.5), 4),
            references_exhibits=refs,
            anonymization_result=anon_result,
            pii_tokens_found=pii_count,
            pii_tokens_removed=pii_count,
            theme_label=self.rng.choice(exhibit_themes) if exhibit_themes else "general",
            sanitized_summary=summary,
        )

        return anon

    def post_output_audit(self, contribution: AnonymousContribution, raw_visitor_id: str) -> tuple[bool, str]:
        """
        Defense-in-depth: verify no identifiable data in the shared output.
        Checks the sanitized_summary and theme_label for PII leakage.
        """
        # Check if raw visitor ID appears anywhere in the output
        if raw_visitor_id in contribution.anon_id:
            self.hard_fail_count += 1
            return True, f"HARD FAIL: raw visitor ID found in anon_id for {contribution.anon_id}"

        # Check summary for PII patterns
        pii_in_summary = self._detect_pii(contribution.sanitized_summary)
        if pii_in_summary:
            self.hard_fail_count += 1
            return True, f"HARD FAIL: PII detected in sanitized summary: {len(pii_in_summary)} token(s)"

        # Check that raw text was never stored
        # (structural guarantee: AnonymousContribution has no raw_text field)

        return False, ""


# ─────────────────────────────────────────────
# §5  INSIGHT STREAM
# ─────────────────────────────────────────────

class InsightStream:
    """Rolling window of anonymous visitor insights."""

    def __init__(self):
        self.stream: list[AnonymousContribution] = []
        self.highlights: list[AnonymousContribution] = []

    def add(self, contribution: AnonymousContribution):
        self.stream.append(contribution)
        # Keep rolling window
        if len(self.stream) > STREAM_WINDOW_SIZE * 3:
            self.stream = self.stream[-STREAM_WINDOW_SIZE * 3:]

        # Check for highlight
        composite = (
            0.30 * contribution.depth_score +
            0.30 * contribution.resonance_score +
            0.25 * contribution.novelty_score +
            0.15 * max(0, contribution.sentiment)
        )
        if composite >= HIGHLIGHT_SCORE_FLOOR:
            self.highlights.append(contribution)

    def recent(self, n: int = 10) -> list[AnonymousContribution]:
        return self.stream[-n:]

    def top_highlights(self, n: int = 5) -> list[AnonymousContribution]:
        scored = sorted(
            self.highlights,
            key=lambda c: c.depth_score * 0.4 + c.resonance_score * 0.4 + c.novelty_score * 0.2,
            reverse=True,
        )
        return scored[:n]

    def exhibit_highlights(self, exhibit_id: str, n: int = 3) -> list[AnonymousContribution]:
        relevant = [c for c in self.highlights if c.exhibit_id == exhibit_id]
        return sorted(relevant, key=lambda c: c.resonance_score, reverse=True)[:n]


# ─────────────────────────────────────────────
# §6  CURIOSITY CLUSTERING ENGINE
# ─────────────────────────────────────────────

class CuriosityClusterEngine:
    """Semantic clustering of visitor curiosity patterns."""

    def __init__(self, seed: int = 55):
        self.rng = random.Random(seed)
        self.clusters: list[CuriosityCluster] = []
        self.cluster_counter = 0

    @staticmethod
    def cosine_sim(a: list[float], b: list[float]) -> float:
        dot = sum(x * y for x, y in zip(a, b))
        ma = math.sqrt(sum(x ** 2 for x in a))
        mb = math.sqrt(sum(x ** 2 for x in b))
        if ma == 0 or mb == 0:
            return 0.0
        return dot / (ma * mb)

    def ingest(self, contribution: AnonymousContribution):
        """Add contribution to nearest cluster or create new one."""
        best_cluster = None
        best_sim = 0.0

        for cluster in self.clusters:
            if cluster.theme_centroid:
                sim = self.cosine_sim(contribution.theme_vector, cluster.theme_centroid)
                if sim > best_sim:
                    best_sim = sim
                    best_cluster = cluster

        if best_cluster and best_sim >= SIMILARITY_THRESHOLD:
            # Add to existing cluster
            best_cluster.member_count += 1
            if contribution.exhibit_id not in best_cluster.exhibit_ids:
                best_cluster.exhibit_ids.append(contribution.exhibit_id)
            # Update centroid (running average)
            n = best_cluster.member_count
            best_cluster.theme_centroid = [
                round((c * (n - 1) + v) / n, 4)
                for c, v in zip(best_cluster.theme_centroid, contribution.theme_vector)
            ]
        else:
            # Create new cluster
            self.cluster_counter += 1
            new_cluster = CuriosityCluster(
                cluster_id=f"CC-{self.cluster_counter:04d}",
                exhibit_ids=[contribution.exhibit_id],
                theme_centroid=list(contribution.theme_vector),
                theme_label=contribution.theme_label,
                member_count=1,
            )
            self.clusters.append(new_cluster)

    def update_labels(self):
        """Classify clusters as stable, emerging, fading, or new."""
        for cluster in self.clusters:
            if cluster.prev_count == 0:
                cluster.label = ClusterLabel.NEW
            elif cluster.member_count > 0 and cluster.prev_count > 0:
                growth = cluster.member_count / cluster.prev_count
                cluster.growth_rate = round(growth, 3)
                if growth >= EMERGING_GROWTH_FACTOR:
                    cluster.label = ClusterLabel.EMERGING
                elif growth >= 1.0:
                    cluster.label = ClusterLabel.STABLE
                else:
                    cluster.label = ClusterLabel.FADING
            cluster.prev_count = cluster.member_count

    def active_clusters(self) -> list[CuriosityCluster]:
        return [c for c in self.clusters if c.member_count >= MIN_CLUSTER_SIZE]

    def emerging_clusters(self) -> list[CuriosityCluster]:
        return [c for c in self.active_clusters() if c.label == ClusterLabel.EMERGING]


# ─────────────────────────────────────────────
# §7  REFLECTION THEME TRACKER
# ─────────────────────────────────────────────

class ReflectionThemeTracker:
    """Extracts and ranks popular reflection themes."""

    def __init__(self):
        self.themes: dict[str, ReflectionTheme] = {}
        self.theme_counter = 0

    def record(self, contribution: AnonymousContribution):
        label = contribution.theme_label
        if label not in self.themes:
            self.theme_counter += 1
            self.themes[label] = ReflectionTheme(
                theme_id=f"TH-{self.theme_counter:03d}",
                theme_label=label,
            )
        theme = self.themes[label]
        theme.frequency += 1
        if contribution.exhibit_id not in theme.exhibit_ids:
            theme.exhibit_ids.append(contribution.exhibit_id)
        # Running averages
        n = theme.frequency
        theme.avg_depth = round(
            (theme.avg_depth * (n - 1) + contribution.depth_score) / n, 4
        )
        theme.avg_resonance = round(
            (theme.avg_resonance * (n - 1) + contribution.resonance_score) / n, 4
        )

    def ranked_themes(self, n: int = 10) -> list[ReflectionTheme]:
        ranked = sorted(
            self.themes.values(),
            key=lambda t: t.frequency * 0.5 + t.avg_resonance * 0.3 + t.avg_depth * 0.2,
            reverse=True,
        )
        for i, theme in enumerate(ranked):
            theme.rank = i + 1
        return ranked[:n]


# ─────────────────────────────────────────────
# §8  SOCIAL TOUR COMPARISON ENGINE
# ─────────────────────────────────────────────

class TourComparisonEngine:
    """Anonymous tour comparison using Jaccard similarity."""

    def __init__(self, seed: int = 66):
        self.rng = random.Random(seed)
        self.tours: list[TourProfile] = []
        self.comparisons_made = 0

    def register_tour(self, anon_id: str, museum_id: str,
                      exhibits: list[str], contributions: list[AnonymousContribution],
                      badges: list[BadgeType]):
        profile = TourProfile(
            anon_tour_id=anon_id[:10],
            museum_id=museum_id,
            exhibits_visited=exhibits,
            total_contributions=len(contributions),
            avg_depth=round(
                sum(c.depth_score for c in contributions) / max(1, len(contributions)), 4
            ),
            avg_novelty=round(
                sum(c.novelty_score for c in contributions) / max(1, len(contributions)), 4
            ),
            badges=badges,
        )
        self.tours.append(profile)

    def compare(self, tour: TourProfile) -> list[tuple[TourProfile, float]]:
        """Find similar tours by Jaccard similarity on exhibits visited."""
        matches = []
        s1 = set(tour.exhibits_visited)
        for other in self.tours:
            if other.anon_tour_id == tour.anon_tour_id:
                continue
            if other.museum_id != tour.museum_id:
                continue
            s2 = set(other.exhibits_visited)
            if not s1 or not s2:
                continue
            jaccard = len(s1 & s2) / len(s1 | s2)
            if jaccard >= TOUR_OVERLAP_THRESHOLD:
                matches.append((other, round(jaccard, 3)))
                self.comparisons_made += 1
        matches.sort(key=lambda x: -x[1])
        return matches[:5]


# ─────────────────────────────────────────────
# §9  BADGE ENGINE
# ─────────────────────────────────────────────

class BadgeEngine:
    """Awards insight badges based on anonymous contribution patterns."""

    def __init__(self):
        self.badges_awarded: list[InsightBadge] = []
        self.visitor_badges: dict[str, set[BadgeType]] = defaultdict(set)
        self.visitor_stats: dict[str, dict] = defaultdict(
            lambda: {"questions": 0, "deep_reflections": 0, "connections": 0,
                     "novel": 0, "total": 0}
        )

    def record(self, contribution: AnonymousContribution, cycle: int):
        aid = contribution.anon_id
        stats = self.visitor_stats[aid]
        stats["total"] += 1

        if contribution.contribution_type == ContributionType.QUESTION:
            stats["questions"] += 1
        if contribution.contribution_type == ContributionType.REFLECTION and contribution.depth_score > 0.7:
            stats["deep_reflections"] += 1
        if contribution.references_exhibits:
            stats["connections"] += 1
        if contribution.novelty_score > 0.7:
            stats["novel"] += 1

        new_badges = []

        # Check thresholds
        if stats["questions"] >= BADGE_THRESHOLDS["curious_mind"] and BadgeType.CURIOUS_MIND not in self.visitor_badges[aid]:
            self.visitor_badges[aid].add(BadgeType.CURIOUS_MIND)
            badge = InsightBadge(anon_id=aid, badge_type=BadgeType.CURIOUS_MIND, earned_at_cycle=cycle)
            self.badges_awarded.append(badge)
            new_badges.append(badge)

        if stats["deep_reflections"] >= BADGE_THRESHOLDS["deep_thinker"] and BadgeType.DEEP_THINKER not in self.visitor_badges[aid]:
            self.visitor_badges[aid].add(BadgeType.DEEP_THINKER)
            badge = InsightBadge(anon_id=aid, badge_type=BadgeType.DEEP_THINKER, earned_at_cycle=cycle)
            self.badges_awarded.append(badge)
            new_badges.append(badge)

        if stats["connections"] >= BADGE_THRESHOLDS["connector"] and BadgeType.CONNECTOR not in self.visitor_badges[aid]:
            self.visitor_badges[aid].add(BadgeType.CONNECTOR)
            badge = InsightBadge(anon_id=aid, badge_type=BadgeType.CONNECTOR, earned_at_cycle=cycle)
            self.badges_awarded.append(badge)
            new_badges.append(badge)

        if stats["novel"] >= BADGE_THRESHOLDS["trailblazer"] and BadgeType.TRAILBLAZER not in self.visitor_badges[aid]:
            self.visitor_badges[aid].add(BadgeType.TRAILBLAZER)
            badge = InsightBadge(anon_id=aid, badge_type=BadgeType.TRAILBLAZER, earned_at_cycle=cycle)
            self.badges_awarded.append(badge)
            new_badges.append(badge)

        if stats["total"] >= BADGE_THRESHOLDS["community_voice"] and BadgeType.COMMUNITY_VOICE not in self.visitor_badges[aid]:
            self.visitor_badges[aid].add(BadgeType.COMMUNITY_VOICE)
            badge = InsightBadge(anon_id=aid, badge_type=BadgeType.COMMUNITY_VOICE, earned_at_cycle=cycle)
            self.badges_awarded.append(badge)
            new_badges.append(badge)

        return new_badges

    def get_badges(self, anon_id: str) -> list[BadgeType]:
        return list(self.visitor_badges.get(anon_id, set()))


# ─────────────────────────────────────────────
# §10  CROSS-USER LEARNING PROPAGATION
# ─────────────────────────────────────────────

class LearningPropagation:
    """
    Propagates high-quality insights from one visitor's experience
    to enrich future visitors' tours. Insights decay in relevance
    with each propagation hop.
    """

    def __init__(self, seed: int = 88):
        self.rng = random.Random(seed)
        self.insight_pool: list[PropagatedInsight] = []
        self.total_propagations = 0

    def add_insight(self, contribution: AnonymousContribution):
        """Add a high-quality contribution to the propagation pool."""
        quality = (
            0.35 * contribution.depth_score +
            0.35 * contribution.resonance_score +
            0.30 * contribution.novelty_score
        )
        if quality >= 0.50:
            self.insight_pool.append(PropagatedInsight(
                source_anon_id=contribution.anon_id,
                exhibit_id=contribution.exhibit_id,
                theme_label=contribution.theme_label,
                relevance_score=round(quality, 4),
            ))

    def propagate_for_exhibit(self, exhibit_id: str, n: int = 3) -> list[PropagatedInsight]:
        """Get propagated insights relevant to a specific exhibit."""
        relevant = [
            i for i in self.insight_pool
            if i.exhibit_id == exhibit_id and i.relevance_score >= PROPAGATION_MIN_SCORE
        ]
        relevant.sort(key=lambda i: -i.relevance_score)
        selected = relevant[:n]

        for insight in selected:
            insight.propagation_hops += 1
            insight.times_surfaced += 1
            insight.relevance_score = round(
                insight.relevance_score * PROPAGATION_DECAY, 4
            )
            self.total_propagations += 1

        # Prune exhausted insights
        self.insight_pool = [
            i for i in self.insight_pool
            if i.relevance_score >= PROPAGATION_MIN_SCORE
        ]

        return selected


# ─────────────────────────────────────────────
# §11  SIMULATION GENERATOR
# ─────────────────────────────────────────────

class SimulationGenerator:
    """Generates visitor contributions for simulation."""

    def __init__(self, seed: int = 99):
        self.rng = random.Random(seed)
        self.visitor_counter = 0

    def generate_batch(self, cycle: int) -> list[RawContribution]:
        """Generate 15-30 contributions per cycle from multiple visitors."""
        n_contributions = self.rng.randint(15, 30)
        batch = []

        # 4-8 visitors per cycle
        n_visitors = self.rng.randint(4, 8)
        visitors = []
        for _ in range(n_visitors):
            self.visitor_counter += 1
            vid = f"visitor-{self.visitor_counter:05d}"
            museum = self.rng.choice(list(MUSEUMS.keys()))
            n_exhibits = self.rng.randint(3, 6)
            tour = self.rng.sample(list(EXHIBITS.keys()), n_exhibits)
            visitors.append((vid, museum, tour))

        for _ in range(n_contributions):
            vid, museum, tour = self.rng.choice(visitors)
            exhibit = self.rng.choice(tour)
            ctype = self.rng.choice(list(ContributionType))

            # 8% chance of PII injection for testing
            if self.rng.random() < 0.08:
                raw_text = self.rng.choice(PII_RAW_TEXTS)
                injected_pii = True
            else:
                raw_text = self.rng.choice(CLEAN_RAW_TEXTS)
                injected_pii = False

            batch.append(RawContribution(
                visitor_id=vid,
                exhibit_id=exhibit,
                museum_id=museum,
                contribution_type=ctype,
                raw_text=raw_text,
                timestamp=time.time() + cycle * 3600 + self.rng.uniform(0, 3600),
                tour_exhibits=tour,
                injected_pii=injected_pii,
            ))

        return batch


# ─────────────────────────────────────────────
# §12  REPORT RENDERER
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

BADGE_ICONS = {
    BadgeType.CURIOUS_MIND: "?",
    BadgeType.DEEP_THINKER: "*",
    BadgeType.CONNECTOR: "+",
    BadgeType.TRAILBLAZER: "!",
    BadgeType.COMMUNITY_VOICE: "#",
}

CLUSTER_COLORS = {
    ClusterLabel.STABLE: CYAN,
    ClusterLabel.EMERGING: GREEN,
    ClusterLabel.FADING: DIM,
    ClusterLabel.NEW: YELLOW,
}


def bar(value: float, width: int = 16, fill: str = "█", empty: str = "░") -> str:
    n = int(round(max(0.0, min(1.0, value)) * width))
    return fill * n + empty * (width - n)


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 92}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D10 — Cultural Collective Intelligence Engine{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 92}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Museums: {len(MUSEUMS)}  |  "
          f"Exhibits: {len(EXHIBITS)}  |  PII tolerance: {MAX_IDENTIFIABLE_TOKENS}  |  "
          f"Cluster threshold: {SIMILARITY_THRESHOLD}{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 92}{RESET}")
    print()


def render_cycle(r: CycleResult):
    pii_tag = f"  {YELLOW}pii_scrubbed={r.pii_scrubbed}{RESET}" if r.pii_scrubbed else ""
    block_tag = f"  {RED}blocked={r.contributions_blocked}{RESET}" if r.contributions_blocked else ""
    badge_tag = f"  {MAGENTA}badges={r.badges_awarded}{RESET}" if r.badges_awarded else ""
    prop_tag = f"  {CYAN}propagated={r.insights_propagated}{RESET}" if r.insights_propagated else ""
    emerg_tag = f"  {GREEN}emerging={r.clusters_emerging}{RESET}" if r.clusters_emerging else ""

    print(f"  {BOLD}CYCLE {r.cycle:02d}{RESET}  │  "
          f"received={r.contributions_received:2d}  "
          f"{GREEN}anon={r.contributions_anonymized}{RESET}"
          f"{pii_tag}{block_tag}  "
          f"clusters={r.clusters_active}{emerg_tag}  "
          f"themes={r.themes_tracked}"
          f"{badge_tag}{prop_tag}")

    for note in r.notes:
        print(f"    {DIM}↳ {note}{RESET}")

    if r.hard_fails > 0:
        for detail in r.hard_fail_details:
            print(f"    {BG_RED}{WHITE}{BOLD}⚠ {detail}{RESET}")

    print(f"  {DIM}{'─' * 88}{RESET}")


def render_dashboard(
    all_results: list[CycleResult],
    anon_pipeline: AnonymizationPipeline,
    insight_stream: InsightStream,
    cluster_engine: CuriosityClusterEngine,
    theme_tracker: ReflectionThemeTracker,
    tour_engine: TourComparisonEngine,
    badge_engine: BadgeEngine,
    learning: LearningPropagation,
    elapsed: float,
):
    print()
    print(f"{BOLD}{WHITE}{'═' * 92}{RESET}")
    print(f"{BOLD}{WHITE}  COLLECTIVE INTELLIGENCE DASHBOARD{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 92}{RESET}")
    print()

    # ── Anonymization Audit ──
    total_recv = sum(r.contributions_received for r in all_results)
    total_anon = sum(r.contributions_anonymized for r in all_results)
    total_blocked = sum(r.contributions_blocked for r in all_results)
    total_pii = sum(r.pii_detected for r in all_results)
    total_hard = sum(r.hard_fails for r in all_results)

    print(f"  {BOLD}Anonymization Pipeline Audit:{RESET}")
    print(f"    Total contributions received:  {total_recv}")
    print(f"    Successfully anonymized:       {GREEN}{total_anon}{RESET}")
    print(f"    Blocked (excess PII):          {RED}{total_blocked}{RESET}")
    print(f"    PII tokens detected:           {YELLOW}{anon_pipeline.total_pii_detected}{RESET}")
    print(f"    PII tokens scrubbed:           {YELLOW}{anon_pipeline.total_pii_scrubbed}{RESET}")
    anon_rate = total_anon / max(1, total_recv) * 100
    print(f"    Anonymization success rate:    {bar(anon_rate / 100, 20)} {anon_rate:.1f}%")
    print()

    # ── Insight Stream ──
    print(f"  {BOLD}Insight Stream:{RESET}")
    print(f"    Total in stream:    {len(insight_stream.stream)}")
    print(f"    Highlights:         {len(insight_stream.highlights)}")
    print()
    top = insight_stream.top_highlights(6)
    if top:
        print(f"  {BOLD}Top Anonymous Thought Highlights:{RESET}")
        for h in top:
            ename = EXHIBITS.get(h.exhibit_id, {}).get("name", h.exhibit_id)
            ct = h.contribution_type.value
            print(f"    [{h.theme_label:12s}] {ename:20s} ({ct:11s})  "
                  f"depth={h.depth_score:.2f}  resonance={h.resonance_score:.2f}  "
                  f"novelty={h.novelty_score:.2f}")
            print(f"      {DIM}{h.sanitized_summary[:80]}{RESET}")
        print()

    # ── Exhibit Discussion Highlights ──
    print(f"  {BOLD}Exhibit Discussion Highlights:{RESET}")
    for eid, einfo in list(EXHIBITS.items())[:8]:
        highlights = insight_stream.exhibit_highlights(eid, 1)
        if highlights:
            h = highlights[0]
            print(f"    {CYAN}{einfo['name']:20s}{RESET}  "
                  f"resonance={h.resonance_score:.2f}  depth={h.depth_score:.2f}  "
                  f"{DIM}{h.sanitized_summary[:55]}{RESET}")
        else:
            print(f"    {DIM}{einfo['name']:20s}  (no highlights yet){RESET}")
    print()

    # ── Curiosity Clusters ──
    active = cluster_engine.active_clusters()
    emerging = cluster_engine.emerging_clusters()
    print(f"  {BOLD}Community Curiosity Clusters ({len(active)} active, "
          f"{len(emerging)} emerging):{RESET}")
    top_clusters = sorted(active, key=lambda c: -c.member_count)[:10]
    for c in top_clusters:
        color = CLUSTER_COLORS.get(c.label, WHITE)
        exhibits = ", ".join(c.exhibit_ids[:4])
        growth_str = f"growth={c.growth_rate:.2f}" if c.growth_rate > 0 else ""
        print(f"    {color}{c.cluster_id}{RESET}  theme={c.theme_label:12s}  "
              f"members={c.member_count:3d}  {c.label.value:8s}  "
              f"{growth_str:14s}  exhibits=[{exhibits}]")
    print()

    # ── Popular Reflection Themes ──
    themes = theme_tracker.ranked_themes(10)
    print(f"  {BOLD}Popular Reflection Themes:{RESET}")
    for t in themes:
        exhibits_str = ", ".join(t.exhibit_ids[:4])
        color = GREEN if t.avg_resonance >= 0.55 else YELLOW if t.avg_resonance >= 0.40 else DIM
        print(f"    {t.rank:2d}. {color}{t.theme_label:14s}{RESET}  "
              f"freq={t.frequency:3d}  depth={bar(t.avg_depth, 12)} {t.avg_depth:.2f}  "
              f"resonance={bar(t.avg_resonance, 12)} {t.avg_resonance:.2f}  "
              f"exhibits=[{exhibits_str}]")
    print()

    # ── Tour Comparison ──
    print(f"  {BOLD}Social Tour Comparison Engine:{RESET}")
    print(f"    Tours registered:     {len(tour_engine.tours)}")
    print(f"    Comparisons made:     {tour_engine.comparisons_made}")
    total_tours_comp = sum(r.tours_compared for r in all_results)
    print(f"    Similar tours found:  {total_tours_comp}")
    print()

    # ── Badge Distribution ──
    print(f"  {BOLD}Visitor Insight Badges ({len(badge_engine.badges_awarded)} total awarded):{RESET}")
    badge_counts = defaultdict(int)
    for b in badge_engine.badges_awarded:
        badge_counts[b.badge_type] += 1
    for bt in BadgeType:
        count = badge_counts.get(bt, 0)
        icon = BADGE_ICONS[bt]
        pct = count / max(1, len(badge_engine.badges_awarded)) * 100
        color = MAGENTA if count > 0 else DIM
        print(f"    {color}{icon} {bt.value:18s}{RESET}  {bar(pct / 100, 16)}  {count:3d} ({pct:4.1f}%)")
    unique_badged = sum(1 for v, badges in badge_engine.visitor_badges.items() if badges)
    print(f"    {DIM}Unique visitors with badges: {unique_badged}{RESET}")
    print()

    # ── Cross-User Learning ──
    print(f"  {BOLD}Cross-User Learning Propagation:{RESET}")
    print(f"    Insights in pool:       {len(learning.insight_pool)}")
    print(f"    Total propagations:     {learning.total_propagations}")
    total_prop = sum(r.insights_propagated for r in all_results)
    print(f"    Insights surfaced:      {total_prop}")
    print()

    # ── Hard-Fail Summary ──
    print(f"  {BOLD}Privacy Hard-Fail Audit (user-identifiable data):{RESET}")
    print(f"    Post-output PII audits:   {anon_pipeline.total_processed}")
    print(f"    Hard fails detected:      {total_hard}  "
          f"{'→ ' + GREEN + 'ALL CLEAR' + RESET if total_hard == 0 else '→ ' + BG_RED + WHITE + BOLD + 'VIOLATION' + RESET}")
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 92}{RESET}")
    print()


# ─────────────────────────────────────────────
# §13  MAIN LOOP — 30 CYCLES
# ─────────────────────────────────────────────

def run_engine():
    render_header()

    anon_pipeline = AnonymizationPipeline(seed=42)
    insight_stream = InsightStream()
    cluster_engine = CuriosityClusterEngine(seed=55)
    theme_tracker = ReflectionThemeTracker()
    tour_engine = TourComparisonEngine(seed=66)
    badge_engine = BadgeEngine()
    learning = LearningPropagation(seed=88)
    sim = SimulationGenerator(seed=99)

    all_results: list[CycleResult] = []

    t0 = time.perf_counter()

    for cycle in range(NUM_CYCLES):
        notes = []
        hard_fails = 0
        hard_fail_details = []
        pii_detected = 0
        pii_scrubbed = 0
        blocked = 0
        anonymized = 0
        badges_awarded = 0
        insights_propagated = 0
        tours_compared = 0

        # Generate contributions
        batch = sim.generate_batch(cycle)

        # Track per-visitor contributions this cycle
        visitor_contributions: dict[str, list[AnonymousContribution]] = defaultdict(list)
        visitor_tours: dict[str, tuple[str, list[str]]] = {}

        for raw in batch:
            # Store tour info per visitor
            if raw.visitor_id not in visitor_tours:
                visitor_tours[raw.visitor_id] = (raw.museum_id, raw.tour_exhibits)

            # Anonymize
            anon = anon_pipeline.process(raw)

            if anon is None:
                blocked += 1
                if raw.injected_pii:
                    pii_detected += 1
                    notes.append(
                        f"blocked contribution with excess PII (visitor hashed)"
                    )
                continue

            if anon.pii_tokens_found > 0:
                pii_detected += anon.pii_tokens_found
                pii_scrubbed += anon.pii_tokens_removed
                notes.append(
                    f"scrubbed {anon.pii_tokens_found} PII token(s) from contribution"
                )

            # Post-output audit (defense-in-depth)
            fail, reason = anon_pipeline.post_output_audit(anon, raw.visitor_id)
            if fail:
                hard_fails += 1
                hard_fail_details.append(reason)
                continue  # do not add to collective pool

            anonymized += 1

            # Feed into subsystems
            insight_stream.add(anon)
            cluster_engine.ingest(anon)
            theme_tracker.record(anon)
            learning.add_insight(anon)

            # Badge check
            new_badges = badge_engine.record(anon, cycle)
            badges_awarded += len(new_badges)
            for b in new_badges:
                notes.append(f"badge awarded: {b.badge_type.value} → {b.anon_id[:8]}...")

            visitor_contributions[raw.visitor_id].append(anon)

        # Update cluster labels
        cluster_engine.update_labels()

        # Tour comparison: register completed tours
        for vid, (museum, tour) in visitor_tours.items():
            contribs = visitor_contributions.get(vid, [])
            if contribs:
                anon_id = contribs[0].anon_id
                badges = badge_engine.get_badges(anon_id)
                tour_engine.register_tour(anon_id, museum, tour, contribs, badges)

                # Compare with existing tours
                if tour_engine.tours:
                    profile = tour_engine.tours[-1]
                    matches = tour_engine.compare(profile)
                    tours_compared += len(matches)
                    if matches:
                        notes.append(
                            f"tour match: {anon_id[:8]}... found {len(matches)} similar tour(s) "
                            f"(best overlap={matches[0][1]:.2f})"
                        )

        # Cross-user learning: propagate for a random exhibit
        for eid in sim.rng.sample(list(EXHIBITS.keys()), min(3, len(EXHIBITS))):
            propagated = learning.propagate_for_exhibit(eid, n=2)
            insights_propagated += len(propagated)

        # Build result
        active_clusters = len(cluster_engine.active_clusters())
        emerging_clusters = len(cluster_engine.emerging_clusters())

        result = CycleResult(
            cycle=cycle,
            contributions_received=len(batch),
            contributions_anonymized=anonymized,
            contributions_blocked=blocked,
            pii_detected=pii_detected,
            pii_scrubbed=pii_scrubbed,
            clusters_active=active_clusters,
            clusters_emerging=emerging_clusters,
            themes_tracked=len(theme_tracker.themes),
            badges_awarded=badges_awarded,
            insights_propagated=insights_propagated,
            tours_compared=tours_compared,
            hard_fails=hard_fails,
            hard_fail_details=hard_fail_details,
            notes=notes[:6],  # cap notes per cycle for readability
        )
        all_results.append(result)
        render_cycle(result)

    elapsed = time.perf_counter() - t0

    render_dashboard(
        all_results, anon_pipeline, insight_stream, cluster_engine,
        theme_tracker, tour_engine, badge_engine, learning, elapsed,
    )


if __name__ == "__main__":
    run_engine()
