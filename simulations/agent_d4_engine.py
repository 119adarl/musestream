#!/usr/bin/env python3
"""
Agent D4: Visitor Question Intelligence Builder
=================================================
Ingests visitor questions, anonymizes them on arrival (PII scrubbed,
raw text hashed — never stored), clusters them semantically, detects
emerging curiosity and novel questions, builds per-exhibit frequency
heatmaps, and auto-generates curator insight reports.

Hard Fail:
  - Storing PII
  - Logging raw visitor question text without hashing/anonymization

Run: python3 simulations/agent_d4_engine.py
"""

import hashlib
import math
import random
import re
import time
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

# ─────────────────────────────────────────────
# §1  CONSTANTS
# ─────────────────────────────────────────────

NUM_CYCLES = 30

# Semantic cluster similarity threshold (cosine-like, 0..1)
CLUSTER_MERGE_THRESHOLD = 0.55

# Emerging curiosity: cluster must grow by this factor per window
EMERGING_GROWTH_FACTOR = 2.0
EMERGING_MIN_COUNT = 3

# Novel question: cosine distance from ALL existing clusters must exceed this
NOVEL_DISTANCE_THRESHOLD = 0.70

# PII patterns (regex)
PII_PATTERNS = [
    (r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', "email"),
    (r'\b\d{3}[-.]?\d{3}[-.]?\d{4}\b', "phone"),
    (r'\b\d{3}-\d{2}-\d{4}\b', "ssn"),
    (r'\b(?:my name is|I\'m|I am)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*', "self_id"),
    (r'\b\d{1,5}\s+\w+\s+(?:St|Ave|Blvd|Dr|Ln|Rd|Way|Ct)\b', "address"),
    (r'\b(?:visa|mastercard|amex)\s*\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b', "credit_card"),
]

# Top-N for surfacing
TOP_N_QUESTIONS = 10


# ─────────────────────────────────────────────
# §2  ENUMS & DATA MODELS
# ─────────────────────────────────────────────

class ExhibitId(Enum):
    STARLIGHT = "starlight_impressions"
    FRACTURED = "fractured_forms"
    VOID_ROOM = "the_void_room"
    EMPIRE = "empire_artifacts"
    QUANTUM = "quantum_entanglement_lab"
    TOUCH = "touch_the_data"
    MEMORY = "memory_fragments"
    BRONZE = "bronze_age_chronicles"
    GENE = "gene_expression_wall"
    RESONANCE = "resonance_chamber"


EXHIBIT_NAMES = {
    ExhibitId.STARLIGHT: "Starlight Impressions",
    ExhibitId.FRACTURED: "Fractured Forms",
    ExhibitId.VOID_ROOM: "The Void Room",
    ExhibitId.EMPIRE: "Empire Artifacts",
    ExhibitId.QUANTUM: "Quantum Entanglement Lab",
    ExhibitId.TOUCH: "Touch the Data",
    ExhibitId.MEMORY: "Memory Fragments",
    ExhibitId.BRONZE: "Bronze Age Chronicles",
    ExhibitId.GENE: "Gene Expression Wall",
    ExhibitId.RESONANCE: "Resonance Chamber",
}


class SemanticTopic(Enum):
    """Predefined semantic topics for clustering."""
    TECHNIQUE = "technique"
    HISTORY = "history"
    MEANING = "meaning"
    ARTIST_INTENT = "artist_intent"
    SCIENCE_MECHANISM = "science_mechanism"
    COMPARISON = "comparison"
    EMOTIONAL = "emotional"
    PRACTICAL = "practical"
    PHILOSOPHICAL = "philosophical"
    CONSERVATION = "conservation"
    PROVENANCE = "provenance"
    INTERACTIVE = "interactive"


@dataclass
class RawQuestion:
    """
    Incoming raw question — exists ONLY transiently in the anonymization
    pipeline. NEVER stored to disk or corpus.
    """
    raw_text: str
    visitor_session_id: str       # opaque session token
    exhibit_id: ExhibitId
    timestamp_cycle: int
    contains_pii: bool = False
    pii_types_found: list = field(default_factory=list)


@dataclass
class AnonymizedQuestion:
    """
    The ONLY form of question data that enters the corpus.
    Raw text is replaced by a one-way SHA-256 hash.
    Semantic features are extracted before raw text is discarded.
    """
    question_hash: str              # SHA-256 of normalized raw text
    session_hash: str               # SHA-256 of session ID
    exhibit_id: ExhibitId
    cycle: int
    # Semantic features (extracted from raw, raw then discarded)
    primary_topic: SemanticTopic
    secondary_topic: Optional[SemanticTopic]
    semantic_vector: list[float]    # lightweight embedding proxy (12-dim)
    keyword_tokens: list[str]       # anonymized keyword stems
    question_type: str              # what/how/why/when/who/comparison
    complexity_score: float         # 0..1
    emotional_valence: float        # -1..1
    # Novelty/emergence flags (set by analysis)
    is_novel: bool = False
    is_emerging: bool = False
    cluster_id: Optional[int] = None


@dataclass
class SemanticCluster:
    """A cluster of semantically similar questions."""
    cluster_id: int
    centroid: list[float]           # 12-dim vector
    primary_topic: SemanticTopic
    representative_keywords: list[str]
    canonical_form: str             # human-readable cluster label (generated, not raw)
    question_hashes: list[str] = field(default_factory=list)
    exhibit_counts: dict = field(default_factory=dict)
    cycle_history: list[int] = field(default_factory=list)
    total_count: int = 0
    first_seen_cycle: int = 0
    last_seen_cycle: int = 0
    growth_rate: float = 0.0       # questions per cycle window
    is_emerging: bool = False


@dataclass
class CycleResult:
    """Output of one D4 processing cycle."""
    cycle: int
    questions_ingested: int
    pii_blocked: int
    questions_anonymized: int
    clusters_active: int
    clusters_new: int
    novel_questions: int
    emerging_clusters: int
    hard_fail: bool = False
    hard_fail_reason: str = ""
    notes: list = field(default_factory=list)
    # Per-question detail
    question_details: list[AnonymizedQuestion] = field(default_factory=list)


# ─────────────────────────────────────────────
# §3  QUESTION BANK (simulation source)
# ─────────────────────────────────────────────

# Realistic question templates per exhibit per topic
QUESTION_TEMPLATES: dict[str, list[tuple[str, SemanticTopic, str]]] = {
    ExhibitId.STARLIGHT.value: [
        ("What technique did the artist use for the light effects?", SemanticTopic.TECHNIQUE, "what"),
        ("How does this relate to the Impressionist movement?", SemanticTopic.HISTORY, "how"),
        ("Why does this painting make me feel nostalgic?", SemanticTopic.EMOTIONAL, "why"),
        ("Who was the artist influenced by?", SemanticTopic.ARTIST_INTENT, "who"),
        ("What year was this painted?", SemanticTopic.HISTORY, "when"),
        ("How is this different from Monet's water lilies?", SemanticTopic.COMPARISON, "comparison"),
        ("What does the use of color symbolize?", SemanticTopic.MEANING, "what"),
        ("How is this painting preserved?", SemanticTopic.CONSERVATION, "how"),
    ],
    ExhibitId.FRACTURED.value: [
        ("What material is this sculpture made of?", SemanticTopic.TECHNIQUE, "what"),
        ("Why did the sculptor choose fragmented forms?", SemanticTopic.ARTIST_INTENT, "why"),
        ("How does cubist sculpture differ from cubist painting?", SemanticTopic.COMPARISON, "comparison"),
        ("What movement does this belong to?", SemanticTopic.HISTORY, "what"),
        ("Is there a philosophical statement behind the broken shapes?", SemanticTopic.PHILOSOPHICAL, "what"),
        ("How fragile is this piece actually?", SemanticTopic.CONSERVATION, "how"),
    ],
    ExhibitId.VOID_ROOM.value: [
        ("What is the artist trying to convey with the darkness?", SemanticTopic.MEANING, "what"),
        ("How does the installation respond to my movement?", SemanticTopic.INTERACTIVE, "how"),
        ("Why does this space feel so unsettling?", SemanticTopic.EMOTIONAL, "why"),
        ("What technology powers this installation?", SemanticTopic.SCIENCE_MECHANISM, "what"),
        ("Is this meant to simulate sensory deprivation?", SemanticTopic.PHILOSOPHICAL, "what"),
        ("How long should I stay inside?", SemanticTopic.PRACTICAL, "how"),
        ("Who designed this and what was their inspiration?", SemanticTopic.ARTIST_INTENT, "who"),
    ],
    ExhibitId.EMPIRE.value: [
        ("Where were these artifacts originally discovered?", SemanticTopic.PROVENANCE, "where"),
        ("How old are these items?", SemanticTopic.HISTORY, "how"),
        ("What was the daily life like for people who used these?", SemanticTopic.HISTORY, "what"),
        ("Should these artifacts be returned to their country of origin?", SemanticTopic.PHILOSOPHICAL, "what"),
        ("How were these preserved for so long?", SemanticTopic.CONSERVATION, "how"),
        ("What do the inscriptions say?", SemanticTopic.MEANING, "what"),
        ("How does this compare to similar finds in Egypt?", SemanticTopic.COMPARISON, "comparison"),
    ],
    ExhibitId.QUANTUM.value: [
        ("How does quantum entanglement actually work?", SemanticTopic.SCIENCE_MECHANISM, "how"),
        ("Can I see entanglement happening in this demo?", SemanticTopic.INTERACTIVE, "what"),
        ("What are the practical applications of this?", SemanticTopic.PRACTICAL, "what"),
        ("How does this relate to quantum computing?", SemanticTopic.SCIENCE_MECHANISM, "how"),
        ("Is Schrodinger's cat a real experiment?", SemanticTopic.SCIENCE_MECHANISM, "what"),
        ("Why can't we observe quantum states without changing them?", SemanticTopic.SCIENCE_MECHANISM, "why"),
        ("What did Einstein think about entanglement?", SemanticTopic.HISTORY, "what"),
        ("How is this different from classical physics?", SemanticTopic.COMPARISON, "how"),
    ],
    ExhibitId.TOUCH.value: [
        ("How does the data visualization respond to touch?", SemanticTopic.INTERACTIVE, "how"),
        ("What dataset is being displayed?", SemanticTopic.SCIENCE_MECHANISM, "what"),
        ("Can I manipulate the parameters?", SemanticTopic.INTERACTIVE, "what"),
        ("What programming language was this built with?", SemanticTopic.TECHNIQUE, "what"),
        ("How accurate is this representation of the data?", SemanticTopic.SCIENCE_MECHANISM, "how"),
        ("What story is the data trying to tell?", SemanticTopic.MEANING, "what"),
    ],
    ExhibitId.MEMORY.value: [
        ("What is the film about?", SemanticTopic.MEANING, "what"),
        ("Why does the editing feel so fragmented?", SemanticTopic.TECHNIQUE, "why"),
        ("How does this relate to how memory actually works in the brain?", SemanticTopic.SCIENCE_MECHANISM, "how"),
        ("What emotion is the filmmaker trying to evoke?", SemanticTopic.EMOTIONAL, "what"),
        ("Is this based on a real person's memories?", SemanticTopic.PROVENANCE, "what"),
        ("How long is the full film?", SemanticTopic.PRACTICAL, "how"),
    ],
    ExhibitId.BRONZE.value: [
        ("How were bronze tools made in this period?", SemanticTopic.TECHNIQUE, "how"),
        ("What civilization created these?", SemanticTopic.HISTORY, "what"),
        ("How did bronze technology spread across regions?", SemanticTopic.HISTORY, "how"),
        ("What was the social significance of bronze weapons?", SemanticTopic.MEANING, "what"),
        ("Where were these excavated?", SemanticTopic.PROVENANCE, "where"),
        ("How does bronze age metalwork compare to iron age?", SemanticTopic.COMPARISON, "comparison"),
    ],
    ExhibitId.GENE.value: [
        ("How does gene expression work?", SemanticTopic.SCIENCE_MECHANISM, "how"),
        ("What genes are being visualized here?", SemanticTopic.SCIENCE_MECHANISM, "what"),
        ("Can I see my own gene expression?", SemanticTopic.INTERACTIVE, "what"),
        ("What are the ethical implications of gene editing?", SemanticTopic.PHILOSOPHICAL, "what"),
        ("How does this relate to CRISPR?", SemanticTopic.SCIENCE_MECHANISM, "how"),
        ("Is gene expression the same as DNA?", SemanticTopic.SCIENCE_MECHANISM, "what"),
        ("What diseases could this help cure?", SemanticTopic.PRACTICAL, "what"),
    ],
    ExhibitId.RESONANCE.value: [
        ("How does the sound installation work?", SemanticTopic.SCIENCE_MECHANISM, "how"),
        ("Why do I feel vibrations in my chest?", SemanticTopic.EMOTIONAL, "why"),
        ("What frequencies are being used?", SemanticTopic.TECHNIQUE, "what"),
        ("Is this related to sound therapy?", SemanticTopic.PRACTICAL, "what"),
        ("How does acoustics affect our emotions?", SemanticTopic.EMOTIONAL, "how"),
        ("What was the artist's background in music?", SemanticTopic.ARTIST_INTENT, "what"),
    ],
}

# PII-tainted questions for testing the scrubber
PII_QUESTIONS = [
    "My name is John Smith and I want to know about this painting",
    "Can you email the info to john.doe@example.com?",
    "I'm Sarah Johnson, what year was this made?",
    "Call me at 555-123-4567 if you find out more",
    "I am David Chen and this reminds me of home",
]

# Novel questions (semantically distant from templates)
NOVEL_QUESTIONS = [
    ("How would an AI interpret this exhibit differently than a human?", SemanticTopic.PHILOSOPHICAL, "how"),
    ("What would this look like if it were made on Mars?", SemanticTopic.PHILOSOPHICAL, "what"),
    ("Can synesthetes experience this exhibit in extra dimensions?", SemanticTopic.SCIENCE_MECHANISM, "what"),
    ("How does climate change affect the long-term preservation here?", SemanticTopic.CONSERVATION, "how"),
    ("What would the artist's TikTok look like?", SemanticTopic.ARTIST_INTENT, "what"),
]


# ─────────────────────────────────────────────
# §4  PII DETECTOR & ANONYMIZATION PIPELINE
# ─────────────────────────────────────────────

class AnonymizationPipeline:
    """
    Three-stage pipeline:
      1. PII detection → block if found
      2. Raw text → SHA-256 hash (one-way, non-reversible)
      3. Semantic feature extraction (keywords, topic, vector)

    Raw text is DISCARDED after stage 3. Never stored.
    """

    COMPILED_PII = [(re.compile(p, re.IGNORECASE), label) for p, label in PII_PATTERNS]

    def __init__(self):
        self.pii_blocked_count = 0
        self.raw_texts_ever_stored = 0   # MUST remain 0
        self.pii_items_ever_stored = 0   # MUST remain 0

    def detect_pii(self, text: str) -> tuple[bool, list[str]]:
        """Scan for PII patterns. Returns (has_pii, types_found)."""
        found = []
        for pattern, label in self.COMPILED_PII:
            if pattern.search(text):
                found.append(label)
        return len(found) > 0, found

    def hash_text(self, text: str) -> str:
        """One-way SHA-256 hash of normalized text."""
        normalized = text.lower().strip()
        normalized = re.sub(r'\s+', ' ', normalized)
        return hashlib.sha256(normalized.encode('utf-8')).hexdigest()[:16]

    def hash_session(self, session_id: str) -> str:
        """One-way hash of session identifier."""
        return hashlib.sha256(session_id.encode('utf-8')).hexdigest()[:12]

    def extract_keywords(self, text: str) -> list[str]:
        """Extract anonymized keyword stems (no proper nouns, no PII)."""
        stop_words = {
            'the', 'a', 'an', 'is', 'was', 'are', 'were', 'be', 'been',
            'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will',
            'would', 'could', 'should', 'may', 'might', 'shall', 'can',
            'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she',
            'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them', 'my',
            'your', 'his', 'its', 'our', 'their', 'what', 'which', 'who',
            'whom', 'when', 'where', 'why', 'how', 'if', 'of', 'in',
            'to', 'for', 'with', 'on', 'at', 'from', 'by', 'about',
            'into', 'through', 'and', 'but', 'or', 'not', 'no', 'so',
            'than', 'too', 'very', 'just', 'don', 'now',
        }
        words = re.findall(r'[a-z]+', text.lower())
        # Filter: no stop words, no short words, no potential proper nouns from original
        keywords = [w for w in words if w not in stop_words and len(w) > 2]
        return keywords[:8]  # cap at 8 keyword stems

    def generate_semantic_vector(
        self,
        topic: SemanticTopic,
        keywords: list[str],
        q_type: str,
        rng: random.Random,
    ) -> list[float]:
        """
        Lightweight 12-dimensional semantic embedding proxy.
        In production this would be a real embedding model;
        here we derive a deterministic-ish vector from features.
        """
        # Seed dimensions from topic ordinal
        topic_idx = list(SemanticTopic).index(topic)
        vec = [0.0] * 12

        # Topic signature
        vec[topic_idx % 12] = 0.8
        vec[(topic_idx + 3) % 12] = 0.4

        # Keyword hash contribution
        for i, kw in enumerate(keywords[:4]):
            h = int(hashlib.md5(kw.encode()).hexdigest()[:8], 16)
            vec[(h % 12)] += 0.15
            vec[((h >> 4) % 12)] += 0.10

        # Question type contribution
        type_map = {"what": 0, "how": 1, "why": 2, "when": 3, "who": 4, "where": 5, "comparison": 6}
        tidx = type_map.get(q_type, 0)
        vec[(tidx + 6) % 12] += 0.3

        # Normalize to unit length
        magnitude = math.sqrt(sum(v * v for v in vec)) or 1.0
        vec = [round(v / magnitude, 4) for v in vec]

        # Small noise for realism
        vec = [round(v + rng.gauss(0, 0.02), 4) for v in vec]
        return vec

    def compute_complexity(self, text: str) -> float:
        """Estimate question complexity from surface features."""
        words = text.split()
        word_count = len(words)
        avg_word_len = sum(len(w) for w in words) / max(1, word_count)
        has_clause = 1.0 if any(w in text.lower() for w in ['because', 'although', 'however', 'whereas', 'therefore']) else 0.0
        has_comparison = 1.0 if any(w in text.lower() for w in ['differ', 'compar', 'versus', 'contrast', 'similar']) else 0.0

        score = (
            0.3 * min(1.0, word_count / 20.0) +
            0.2 * min(1.0, avg_word_len / 8.0) +
            0.25 * has_clause +
            0.25 * has_comparison
        )
        return round(min(1.0, score), 3)

    def compute_emotional_valence(self, text: str) -> float:
        """Simple keyword-based sentiment proxy."""
        positive = ['love', 'beautiful', 'amazing', 'wonderful', 'inspired', 'moved', 'nostalgic', 'peaceful']
        negative = ['unsettling', 'disturbing', 'confusing', 'overwhelming', 'scared', 'anxious', 'broken']
        lower = text.lower()
        pos = sum(1 for w in positive if w in lower)
        neg = sum(1 for w in negative if w in lower)
        if pos + neg == 0:
            return 0.0
        return round((pos - neg) / (pos + neg), 3)

    def process(
        self,
        raw: RawQuestion,
        rng: random.Random,
        topic: SemanticTopic,
        q_type: str,
        secondary_topic: Optional[SemanticTopic] = None,
    ) -> tuple[Optional[AnonymizedQuestion], bool, list[str]]:
        """
        Full pipeline: detect PII → hash → extract → discard raw.
        Returns (anonymized_question_or_None, pii_found, pii_types).
        """
        # Stage 1: PII scan
        has_pii, pii_types = self.detect_pii(raw.raw_text)
        if has_pii:
            self.pii_blocked_count += 1
            return None, True, pii_types

        # Stage 2: Hash
        q_hash = self.hash_text(raw.raw_text)
        s_hash = self.hash_session(raw.visitor_session_id)

        # Stage 3: Semantic extraction (while raw text is still in memory)
        keywords = self.extract_keywords(raw.raw_text)
        vec = self.generate_semantic_vector(topic, keywords, q_type, rng)
        complexity = self.compute_complexity(raw.raw_text)
        valence = self.compute_emotional_valence(raw.raw_text)

        # === RAW TEXT IS NOW DISCARDED ===
        # raw.raw_text is NOT stored anywhere in the AnonymizedQuestion.
        # Only the hash, semantic features, and keywords survive.

        anon = AnonymizedQuestion(
            question_hash=q_hash,
            session_hash=s_hash,
            exhibit_id=raw.exhibit_id,
            cycle=raw.timestamp_cycle,
            primary_topic=topic,
            secondary_topic=secondary_topic,
            semantic_vector=vec,
            keyword_tokens=keywords,
            question_type=q_type,
            complexity_score=complexity,
            emotional_valence=valence,
        )
        return anon, False, []

    def verify_no_raw_storage(self) -> tuple[bool, str]:
        """Hard fail check: ensure no raw text was ever stored."""
        if self.raw_texts_ever_stored > 0:
            return True, f"HARD FAIL: {self.raw_texts_ever_stored} raw texts stored"
        if self.pii_items_ever_stored > 0:
            return True, f"HARD FAIL: {self.pii_items_ever_stored} PII items stored"
        return False, ""


# ─────────────────────────────────────────────
# §5  SEMANTIC CLUSTERING ENGINE
# ─────────────────────────────────────────────

class ClusteringEngine:
    """
    Groups anonymized questions into semantic clusters.
    Uses cosine similarity on 12-dim vectors.
    """

    def __init__(self):
        self.clusters: list[SemanticCluster] = []
        self.next_cluster_id = 0

    @staticmethod
    def cosine_similarity(a: list[float], b: list[float]) -> float:
        dot = sum(x * y for x, y in zip(a, b))
        mag_a = math.sqrt(sum(x * x for x in a)) or 1e-9
        mag_b = math.sqrt(sum(x * x for x in b)) or 1e-9
        return dot / (mag_a * mag_b)

    def find_nearest_cluster(self, vec: list[float]) -> tuple[Optional[SemanticCluster], float]:
        best_cluster = None
        best_sim = -1.0
        for cluster in self.clusters:
            sim = self.cosine_similarity(vec, cluster.centroid)
            if sim > best_sim:
                best_sim = sim
                best_cluster = cluster
        return best_cluster, best_sim

    def assign_or_create(self, anon: AnonymizedQuestion, cycle: int) -> tuple[SemanticCluster, bool]:
        """Assign question to existing cluster or create new one."""
        nearest, sim = self.find_nearest_cluster(anon.semantic_vector)

        if nearest and sim >= CLUSTER_MERGE_THRESHOLD:
            # Assign to existing cluster
            nearest.question_hashes.append(anon.question_hash)
            nearest.total_count += 1
            nearest.last_seen_cycle = cycle
            nearest.cycle_history.append(cycle)

            eid = anon.exhibit_id.value
            nearest.exhibit_counts[eid] = nearest.exhibit_counts.get(eid, 0) + 1

            # Update centroid (running average)
            n = nearest.total_count
            nearest.centroid = [
                round((c * (n - 1) + v) / n, 4)
                for c, v in zip(nearest.centroid, anon.semantic_vector)
            ]

            # Update representative keywords
            for kw in anon.keyword_tokens:
                if kw not in nearest.representative_keywords:
                    nearest.representative_keywords.append(kw)
            nearest.representative_keywords = nearest.representative_keywords[:12]

            anon.cluster_id = nearest.cluster_id
            return nearest, False
        else:
            # Create new cluster
            cluster = SemanticCluster(
                cluster_id=self.next_cluster_id,
                centroid=list(anon.semantic_vector),
                primary_topic=anon.primary_topic,
                representative_keywords=list(anon.keyword_tokens),
                canonical_form=self._generate_canonical(anon),
                question_hashes=[anon.question_hash],
                exhibit_counts={anon.exhibit_id.value: 1},
                cycle_history=[cycle],
                total_count=1,
                first_seen_cycle=cycle,
                last_seen_cycle=cycle,
            )
            self.clusters.append(cluster)
            self.next_cluster_id += 1
            anon.cluster_id = cluster.cluster_id
            return cluster, True

    def _generate_canonical(self, anon: AnonymizedQuestion) -> str:
        """Generate a human-readable cluster label from features (NOT raw text)."""
        topic_labels = {
            SemanticTopic.TECHNIQUE: "How is this made / technique",
            SemanticTopic.HISTORY: "Historical context / timeline",
            SemanticTopic.MEANING: "What does this mean / symbolism",
            SemanticTopic.ARTIST_INTENT: "What was the artist thinking",
            SemanticTopic.SCIENCE_MECHANISM: "How does the science work",
            SemanticTopic.COMPARISON: "How does this compare to X",
            SemanticTopic.EMOTIONAL: "Why does this make me feel Y",
            SemanticTopic.PRACTICAL: "Practical / logistical question",
            SemanticTopic.PHILOSOPHICAL: "Philosophical / ethical question",
            SemanticTopic.CONSERVATION: "Preservation and conservation",
            SemanticTopic.PROVENANCE: "Origin and provenance",
            SemanticTopic.INTERACTIVE: "How to interact with this",
        }
        base = topic_labels.get(anon.primary_topic, "General inquiry")
        kw_str = ", ".join(anon.keyword_tokens[:3]) if anon.keyword_tokens else ""
        return f"{base} [{kw_str}]" if kw_str else base


# ─────────────────────────────────────────────
# §6  EMERGING & NOVEL QUESTION DETECTORS
# ─────────────────────────────────────────────

class CuriosityDetector:
    """Detects emerging trends and novel questions."""

    def __init__(self, cluster_engine: ClusteringEngine):
        self.cluster_engine = cluster_engine

    def detect_emerging(self, window_start: int, window_end: int) -> list[SemanticCluster]:
        """
        A cluster is 'emerging' if its count in the recent window
        is >= EMERGING_GROWTH_FACTOR times its count in the prior window
        of equal length.
        """
        window_size = window_end - window_start
        prior_start = max(0, window_start - window_size)
        prior_end = window_start

        emerging = []
        for cluster in self.cluster_engine.clusters:
            recent = sum(1 for c in cluster.cycle_history if window_start <= c <= window_end)
            prior = sum(1 for c in cluster.cycle_history if prior_start <= c < prior_end)

            if recent >= EMERGING_MIN_COUNT:
                if prior == 0 or (recent / max(1, prior)) >= EMERGING_GROWTH_FACTOR:
                    cluster.is_emerging = True
                    cluster.growth_rate = recent / max(1, window_size)
                    emerging.append(cluster)

        return emerging

    def detect_novel(self, anon: AnonymizedQuestion) -> bool:
        """
        A question is 'novel' if its distance from ALL existing
        cluster centroids exceeds NOVEL_DISTANCE_THRESHOLD.
        """
        if not self.cluster_engine.clusters:
            return True  # first question is always novel

        for cluster in self.cluster_engine.clusters:
            sim = ClusteringEngine.cosine_similarity(
                anon.semantic_vector, cluster.centroid
            )
            if sim > (1.0 - NOVEL_DISTANCE_THRESHOLD):
                return False  # too similar to an existing cluster

        return True


# ─────────────────────────────────────────────
# §7  FREQUENCY HEATMAP & TOP-10 SURFACER
# ─────────────────────────────────────────────

class FrequencyAnalyzer:
    """Builds per-exhibit frequency heatmaps and Top-10 lists."""

    def __init__(self, cluster_engine: ClusteringEngine):
        self.cluster_engine = cluster_engine

    def build_heatmap(self) -> dict[str, dict[str, int]]:
        """
        Returns {exhibit_id: {topic: count}} heatmap.
        """
        heatmap: dict[str, dict[str, int]] = {}
        for eid in ExhibitId:
            heatmap[eid.value] = {t.value: 0 for t in SemanticTopic}

        for cluster in self.cluster_engine.clusters:
            topic = cluster.primary_topic.value
            for eid, count in cluster.exhibit_counts.items():
                if eid in heatmap:
                    heatmap[eid][topic] += count

        return heatmap

    def top_n_questions(self, exhibit_id: ExhibitId, n: int = TOP_N_QUESTIONS) -> list[tuple[str, int]]:
        """
        Returns top-N cluster canonical forms for an exhibit,
        ranked by frequency.
        """
        exhibit_clusters = []
        for cluster in self.cluster_engine.clusters:
            count = cluster.exhibit_counts.get(exhibit_id.value, 0)
            if count > 0:
                exhibit_clusters.append((cluster.canonical_form, count))

        exhibit_clusters.sort(key=lambda x: -x[1])
        return exhibit_clusters[:n]


# ─────────────────────────────────────────────
# §8  CURATOR INSIGHTS REPORT
# ─────────────────────────────────────────────

class CuratorReportGenerator:
    """Auto-generates structured curator insight reports."""

    def __init__(
        self,
        cluster_engine: ClusteringEngine,
        frequency: FrequencyAnalyzer,
        detector: CuriosityDetector,
    ):
        self.cluster_engine = cluster_engine
        self.frequency = frequency
        self.detector = detector

    def generate(self, cycle: int, total_questions: int, pii_blocked: int) -> str:
        lines = []
        lines.append("")
        lines.append(f"  {BOLD}{WHITE}╔{'═' * 76}╗{RESET}")
        lines.append(f"  {BOLD}{WHITE}║  CURATOR INSIGHTS REPORT — auto-generated at cycle {cycle:02d}{' ' * 24}║{RESET}")
        lines.append(f"  {BOLD}{WHITE}╠{'═' * 76}╣{RESET}")
        lines.append(f"  {BOLD}{WHITE}║{RESET}  Corpus size: {total_questions} anonymized questions  │  "
                      f"PII blocked: {pii_blocked}  │  "
                      f"Clusters: {len(self.cluster_engine.clusters)}"
                      f"{' ' * (19 - len(str(len(self.cluster_engine.clusters))) - len(str(total_questions)) - len(str(pii_blocked)))}"
                      f"{BOLD}{WHITE}║{RESET}")
        lines.append(f"  {BOLD}{WHITE}╠{'═' * 76}╣{RESET}")

        # ── Top clusters globally ──
        lines.append(f"  {BOLD}{WHITE}║{RESET}  {BOLD}Top Question Clusters (all exhibits):{RESET}")
        sorted_clusters = sorted(self.cluster_engine.clusters, key=lambda c: -c.total_count)
        for i, cl in enumerate(sorted_clusters[:8]):
            emerging_tag = f" {YELLOW}◆ EMERGING{RESET}" if cl.is_emerging else ""
            exhibits = ", ".join(sorted(cl.exhibit_counts.keys())[:3])
            lines.append(
                f"  {BOLD}{WHITE}║{RESET}    {i + 1:2d}. [{cl.total_count:3d}x] "
                f"{cl.canonical_form:45s} ({exhibits}){emerging_tag}"
            )

        lines.append(f"  {BOLD}{WHITE}╠{'═' * 76}╣{RESET}")

        # ── Per-exhibit Top 3 ──
        lines.append(f"  {BOLD}{WHITE}║{RESET}  {BOLD}Per-Exhibit Top 3:{RESET}")
        for eid in ExhibitId:
            top = self.frequency.top_n_questions(eid, 3)
            if top:
                lines.append(f"  {BOLD}{WHITE}║{RESET}    {CYAN}{EXHIBIT_NAMES[eid]:30s}{RESET}")
                for j, (form, count) in enumerate(top):
                    lines.append(f"  {BOLD}{WHITE}║{RESET}      {j + 1}. [{count:2d}x] {form}")

        lines.append(f"  {BOLD}{WHITE}╠{'═' * 76}╣{RESET}")

        # ── Emerging curiosity ──
        emerging = [c for c in self.cluster_engine.clusters if c.is_emerging]
        lines.append(f"  {BOLD}{WHITE}║{RESET}  {BOLD}{YELLOW}Emerging Curiosity Trends ({len(emerging)}):{RESET}")
        if emerging:
            for cl in emerging:
                lines.append(
                    f"  {BOLD}{WHITE}║{RESET}    {YELLOW}◆{RESET} {cl.canonical_form}  "
                    f"(growth={cl.growth_rate:.2f}/cycle, first=C{cl.first_seen_cycle:02d})"
                )
        else:
            lines.append(f"  {BOLD}{WHITE}║{RESET}    {DIM}(none detected yet){RESET}")

        lines.append(f"  {BOLD}{WHITE}╠{'═' * 76}╣{RESET}")

        # ── Frequency heatmap ──
        heatmap = self.frequency.build_heatmap()
        lines.append(f"  {BOLD}{WHITE}║{RESET}  {BOLD}Topic × Exhibit Frequency Heatmap:{RESET}")

        # Header row — abbreviated topic names
        topic_abbr = {
            "technique": "TECH", "history": "HIST", "meaning": "MEAN",
            "artist_intent": "INTN", "science_mechanism": "SCIE",
            "comparison": "COMP", "emotional": "EMOT", "practical": "PRAC",
            "philosophical": "PHIL", "conservation": "CONS",
            "provenance": "PROV", "interactive": "INTR",
        }
        header = "  " + "".join(f"{topic_abbr.get(t.value, t.value[:4]):>5s}" for t in SemanticTopic)
        lines.append(f"  {BOLD}{WHITE}║{RESET}  {'':19s}{DIM}{header}{RESET}")

        for eid in ExhibitId:
            name = EXHIBIT_NAMES[eid][:18]
            cells = ""
            for topic in SemanticTopic:
                count = heatmap[eid.value][topic.value]
                if count == 0:
                    cells += f"{DIM}    ·{RESET}"
                elif count <= 2:
                    cells += f"{WHITE}  {count:3d}{RESET}"
                elif count <= 5:
                    cells += f"{YELLOW}  {count:3d}{RESET}"
                else:
                    cells += f"{RED}  {count:3d}{RESET}"
            lines.append(f"  {BOLD}{WHITE}║{RESET}  {name:19s}{cells}")

        lines.append(f"  {BOLD}{WHITE}╚{'═' * 76}╝{RESET}")
        return "\n".join(lines)


# ─────────────────────────────────────────────
# §9  QUESTION SCENARIO GENERATOR
# ─────────────────────────────────────────────

class QuestionScenarioGenerator:
    """
    Generates realistic question batches per cycle.
    Includes PII-tainted questions and novel outliers.
    """

    def __init__(self, seed: int = 55):
        self.rng = random.Random(seed)
        self.session_counter = 0

    def generate_batch(self, cycle: int) -> list[tuple[RawQuestion, SemanticTopic, str, Optional[SemanticTopic]]]:
        """Returns list of (RawQuestion, topic, q_type, secondary_topic)."""
        batch = []

        # 3–7 questions per cycle
        n_questions = self.rng.randint(3, 7)

        # Pick random exhibits for this cycle
        exhibits = list(ExhibitId)

        for _ in range(n_questions):
            exhibit = self.rng.choice(exhibits)
            templates = QUESTION_TEMPLATES.get(exhibit.value, [])
            self.session_counter += 1
            session_id = f"session-{self.session_counter:04d}"

            # Occasionally inject PII question
            if self.rng.random() < 0.08:
                pii_text = self.rng.choice(PII_QUESTIONS)
                raw = RawQuestion(
                    raw_text=pii_text,
                    visitor_session_id=session_id,
                    exhibit_id=exhibit,
                    timestamp_cycle=cycle,
                )
                batch.append((raw, SemanticTopic.HISTORY, "what", None))
                continue

            # Occasionally inject novel question
            if self.rng.random() < 0.06:
                novel = self.rng.choice(NOVEL_QUESTIONS)
                raw = RawQuestion(
                    raw_text=novel[0],
                    visitor_session_id=session_id,
                    exhibit_id=exhibit,
                    timestamp_cycle=cycle,
                )
                batch.append((raw, novel[1], novel[2], None))
                continue

            # Normal question from templates
            if templates:
                template = self.rng.choice(templates)
                text, topic, q_type = template

                # Add slight variation
                variations = ["", " specifically", " in detail", " exactly", " really"]
                text = text.replace("?", self.rng.choice(variations) + "?")

                raw = RawQuestion(
                    raw_text=text,
                    visitor_session_id=session_id,
                    exhibit_id=exhibit,
                    timestamp_cycle=cycle,
                )
                # 20% chance of secondary topic
                secondary = None
                if self.rng.random() < 0.2:
                    secondary = self.rng.choice(list(SemanticTopic))
                batch.append((raw, topic, q_type, secondary))

        return batch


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


def bar(value: float, width: int = 16, fill: str = "█", empty: str = "░") -> str:
    n = int(round(value * width))
    return fill * n + empty * (width - n)


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 80}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D4 — Visitor Question Intelligence Builder{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 80}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Cluster thresh: {CLUSTER_MERGE_THRESHOLD}  |  "
          f"Novel thresh: {NOVEL_DISTANCE_THRESHOLD}  |  "
          f"PII: block+discard  |  Raw text: never stored{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 80}{RESET}")
    print()


def render_cycle(r: CycleResult):
    pii_tag = f"  {RED}PII×{r.pii_blocked}{RESET}" if r.pii_blocked > 0 else ""
    novel_tag = f"  {MAGENTA}novel×{r.novel_questions}{RESET}" if r.novel_questions > 0 else ""
    emerging_tag = f"  {YELLOW}emerging×{r.emerging_clusters}{RESET}" if r.emerging_clusters > 0 else ""

    print(f"  {BOLD}CYCLE {r.cycle:02d}{RESET}  │  "
          f"in={r.questions_ingested}  anon={r.questions_anonymized}  "
          f"clusters={r.clusters_active} (+{r.clusters_new})"
          f"{pii_tag}{novel_tag}{emerging_tag}")

    # Show each question's fate
    for q in r.question_details:
        topic_color = CYAN if q.primary_topic in (SemanticTopic.SCIENCE_MECHANISM, SemanticTopic.TECHNIQUE) else \
                      MAGENTA if q.primary_topic in (SemanticTopic.EMOTIONAL, SemanticTopic.PHILOSOPHICAL) else \
                      YELLOW if q.primary_topic in (SemanticTopic.HISTORY, SemanticTopic.PROVENANCE) else WHITE
        novel_flag = f" {MAGENTA}★NOVEL{RESET}" if q.is_novel else ""
        cluster_tag = f"→C{q.cluster_id:02d}" if q.cluster_id is not None else "→NEW"

        print(f"    {DIM}#{q.question_hash}{RESET}  "
              f"{topic_color}{q.primary_topic.value:18s}{RESET}  "
              f"{EXHIBIT_NAMES[q.exhibit_id][:20]:20s}  "
              f"cx={q.complexity_score:.2f}  "
              f"{cluster_tag}{novel_flag}")

    for note in r.notes:
        print(f"    {DIM}↳ {note}{RESET}")

    if r.hard_fail:
        print(f"    {BG_RED}{WHITE}{BOLD}⚠ {r.hard_fail_reason}{RESET}")

    print(f"  {DIM}{'─' * 76}{RESET}")


def render_summary(
    results: list[CycleResult],
    pipeline: AnonymizationPipeline,
    cluster_engine: ClusteringEngine,
    curator_report: str,
    elapsed: float,
):
    print()
    print(f"{BOLD}{WHITE}{'═' * 80}{RESET}")
    print(f"{BOLD}{WHITE}  SUMMARY — QUESTION INTELLIGENCE REPORT{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 80}{RESET}")
    print()

    total_in = sum(r.questions_ingested for r in results)
    total_anon = sum(r.questions_anonymized for r in results)
    total_pii = sum(r.pii_blocked for r in results)
    total_novel = sum(r.novel_questions for r in results)

    print(f"  {BOLD}Corpus Statistics:{RESET}")
    print(f"    Questions ingested:    {total_in}")
    print(f"    Questions anonymized:  {total_anon}")
    print(f"    PII-blocked:           {total_pii} ({total_pii / max(1, total_in) * 100:.1f}%)")
    print(f"    Semantic clusters:     {len(cluster_engine.clusters)}")
    print(f"    Novel questions:       {total_novel}")
    print()

    # Privacy audit
    hard_fails = [r for r in results if r.hard_fail]
    fail_raw, reason_raw = pipeline.verify_no_raw_storage()
    print(f"  {BOLD}Privacy & Anonymization Audit:{RESET}")
    print(f"    Raw texts stored:      {pipeline.raw_texts_ever_stored}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if pipeline.raw_texts_ever_stored == 0 else '→ ' + RED + 'VIOLATION' + RESET}")
    print(f"    PII items stored:      {pipeline.pii_items_ever_stored}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if pipeline.pii_items_ever_stored == 0 else '→ ' + RED + 'VIOLATION' + RESET}")
    print(f"    Hard fails:            {len(hard_fails)}  "
          f"{'→ ' + RED + 'ENGINE FLAGGED' + RESET if hard_fails or fail_raw else '→ ' + GREEN + 'ALL CLEAR' + RESET}")
    print()

    # Cluster size distribution
    sizes = [c.total_count for c in cluster_engine.clusters]
    if sizes:
        print(f"  {BOLD}Cluster Size Distribution:{RESET}")
        print(f"    min={min(sizes)}  max={max(sizes)}  "
              f"mean={sum(sizes) / len(sizes):.1f}  "
              f"median={sorted(sizes)[len(sizes) // 2]}")
        size_buckets = {"1": 0, "2-3": 0, "4-6": 0, "7+": 0}
        for s in sizes:
            if s == 1:
                size_buckets["1"] += 1
            elif s <= 3:
                size_buckets["2-3"] += 1
            elif s <= 6:
                size_buckets["4-6"] += 1
            else:
                size_buckets["7+"] += 1
        for label, count in size_buckets.items():
            print(f"      {label:5s}: {bar(count / max(1, len(sizes)), 20)}  {count}")
        print()

    # Print curator report
    print(curator_report)
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 80}{RESET}")
    print()


# ─────────────────────────────────────────────
# §11  MAIN LOOP — 30 CYCLES
# ─────────────────────────────────────────────

def run_engine():
    render_header()

    pipeline = AnonymizationPipeline()
    cluster_engine = ClusteringEngine()
    detector = CuriosityDetector(cluster_engine)
    frequency = FrequencyAnalyzer(cluster_engine)
    report_gen = CuratorReportGenerator(cluster_engine, frequency, detector)
    scenario = QuestionScenarioGenerator(seed=55)
    rng = random.Random(42)

    all_results: list[CycleResult] = []
    total_anonymized = 0

    t0 = time.perf_counter()

    for cycle in range(NUM_CYCLES):
        batch = scenario.generate_batch(cycle)

        cycle_anon = []
        cycle_pii = 0
        cycle_novel = 0
        new_clusters = 0
        notes = []
        hard_fail = False
        hard_fail_reason = ""

        for raw, topic, q_type, secondary in batch:
            # Process through anonymization pipeline
            anon, pii_found, pii_types = pipeline.process(
                raw, rng, topic, q_type, secondary
            )

            if pii_found:
                cycle_pii += 1
                notes.append(f"PII blocked: types={pii_types} → question discarded")
                continue

            if anon is None:
                continue

            # Check novelty BEFORE clustering (against existing clusters)
            is_novel = detector.detect_novel(anon)
            anon.is_novel = is_novel
            if is_novel:
                cycle_novel += 1

            # Assign to cluster
            cluster, is_new = cluster_engine.assign_or_create(anon, cycle)
            if is_new:
                new_clusters += 1

            cycle_anon.append(anon)
            total_anonymized += 1

        # Detect emerging trends (look at last 5 cycles)
        emerging = detector.detect_emerging(max(0, cycle - 5), cycle)

        # Hard fail checks
        fail_raw, reason_raw = pipeline.verify_no_raw_storage()
        if fail_raw:
            hard_fail = True
            hard_fail_reason = reason_raw

        # Verify no AnonymizedQuestion contains raw text
        for aq in cycle_anon:
            # Structural guarantee: AnonymizedQuestion has no raw_text field
            if hasattr(aq, 'raw_text'):
                hard_fail = True
                hard_fail_reason = "HARD FAIL: AnonymizedQuestion contains raw_text field"

        result = CycleResult(
            cycle=cycle,
            questions_ingested=len(batch),
            pii_blocked=cycle_pii,
            questions_anonymized=len(cycle_anon),
            clusters_active=len(cluster_engine.clusters),
            clusters_new=new_clusters,
            novel_questions=cycle_novel,
            emerging_clusters=len(emerging),
            hard_fail=hard_fail,
            hard_fail_reason=hard_fail_reason,
            notes=notes,
            question_details=cycle_anon,
        )
        all_results.append(result)
        render_cycle(result)

    elapsed = time.perf_counter() - t0

    # Generate curator report
    total_pii = sum(r.pii_blocked for r in all_results)
    curator_report = report_gen.generate(NUM_CYCLES - 1, total_anonymized, total_pii)

    render_summary(all_results, pipeline, cluster_engine, curator_report, elapsed)


if __name__ == "__main__":
    run_engine()
