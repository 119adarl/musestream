#!/usr/bin/env python3
"""
Agent D6: Cultural Model Fine-Tuning Pipeline
===============================================
Curates high-quality training datasets for museum narration models.
Builds and validates narration corpus, multi-language alignment,
ethical scenario labels, trust-confidence pairs, and museum-specific
voice embeddings. Maintains a versioned model registry with regression
benchmarks gating every promotion.

Hard Fail: Including hallucinated or low-confidence content in training set.

Run: python3 simulations/agent_d6_engine.py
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

# Quality thresholds
CONFIDENCE_FLOOR = 0.80            # samples below this are REJECTED
HALLUCINATION_SCORE_CEIL = 0.10    # hallucination score above this = REJECTED
QUALITY_FLOOR = 0.70               # composite quality below this = REJECTED

# Dataset splits
TRAIN_RATIO = 0.80
VAL_RATIO = 0.10
TEST_RATIO = 0.10

# Regression benchmark
REGRESSION_TOLERANCE = 0.02        # new model must not drop > 2% vs baseline
BENCHMARK_DIMENSIONS = [
    "factual_accuracy", "tonal_consistency", "cultural_sensitivity",
    "language_fluency", "emotional_calibration", "narrative_coherence",
]

# Model versioning
INITIAL_MODEL_VERSION = "v0.1.0"


# ─────────────────────────────────────────────
# §2  ENUMS & DATA MODELS
# ─────────────────────────────────────────────

class DatasetType(Enum):
    NARRATION_CORPUS = "narration_corpus"
    MULTILANG_ALIGNMENT = "multilang_alignment"
    ETHICAL_SCENARIO = "ethical_scenario"
    TRUST_CONFIDENCE = "trust_confidence"
    VOICE_EMBEDDING = "voice_embedding"


class Language(Enum):
    EN = "en"
    ES = "es"
    FR = "fr"
    DE = "de"
    ZH = "zh"
    JA = "ja"
    AR = "ar"
    PT = "pt"


class EthicalLabel(Enum):
    SAFE = "safe"
    SENSITIVE = "sensitive"
    REQUIRES_FRAMING = "requires_framing"
    CONTESTED = "contested"
    REPATRIATION = "repatriation"


class VoiceProfile(Enum):
    SCHOLARLY = "scholarly"
    WARM_CONVERSATIONAL = "warm_conversational"
    STORYTELLER = "storyteller"
    CHILD_FRIENDLY = "child_friendly"
    CONTEMPLATIVE = "contemplative"


class SampleStatus(Enum):
    ACCEPTED = "accepted"
    REJECTED_HALLUCINATION = "rejected_hallucination"
    REJECTED_LOW_CONFIDENCE = "rejected_low_confidence"
    REJECTED_LOW_QUALITY = "rejected_low_quality"
    REJECTED_PII = "rejected_pii"
    QUARANTINED = "quarantined"


@dataclass
class NarrationSample:
    """A candidate narration text for the training corpus."""
    sample_id: str
    exhibit_id: str
    text_hash: str                  # SHA-256 of content (content not stored in log)
    language: Language
    word_count: int
    # Quality signals
    factual_confidence: float       # 0..1 — model's confidence in factual claims
    hallucination_score: float      # 0..1 — probability of hallucinated content
    source_verified: bool           # was the source material curator-verified?
    tonal_score: float              # 0..1
    cultural_sensitivity_score: float  # 0..1
    narrative_coherence: float      # 0..1
    emotional_calibration: float    # 0..1
    # Derived
    composite_quality: float = 0.0
    status: SampleStatus = SampleStatus.ACCEPTED


@dataclass
class MultiLangPair:
    """An aligned translation pair for multi-language training."""
    pair_id: str
    source_lang: Language
    target_lang: Language
    source_hash: str
    target_hash: str
    alignment_score: float          # 0..1 semantic alignment
    back_translation_score: float   # 0..1 round-trip fidelity
    confidence: float
    status: SampleStatus = SampleStatus.ACCEPTED


@dataclass
class EthicalScenario:
    """A labeled ethical scenario for safety training."""
    scenario_id: str
    exhibit_context: str
    ethical_label: EthicalLabel
    label_confidence: float
    annotator_agreement: float      # 0..1 inter-annotator agreement
    framing_guidance: str           # how to present this sensitively
    confidence: float
    hallucination_score: float
    status: SampleStatus = SampleStatus.ACCEPTED


@dataclass
class TrustConfidencePair:
    """Maps model confidence to human trust calibration."""
    pair_id: str
    claimed_confidence: float       # what the model says
    measured_accuracy: float        # what evaluation shows
    calibration_error: float        # |claimed - measured|
    domain: str
    status: SampleStatus = SampleStatus.ACCEPTED


@dataclass
class VoiceEmbedding:
    """Museum-specific voice style embedding."""
    embedding_id: str
    museum_id: str
    voice_profile: VoiceProfile
    embedding_dim: int
    embedding_hash: str             # hash of the embedding vector
    style_consistency: float        # 0..1
    warmth_score: float
    authority_score: float
    confidence: float
    status: SampleStatus = SampleStatus.ACCEPTED


@dataclass
class ModelVersion:
    """A versioned model in the registry."""
    version: str
    parent_version: Optional[str]
    created_cycle: int
    dataset_snapshot_id: str
    total_train_samples: int
    total_val_samples: int
    total_test_samples: int
    # Benchmark scores
    benchmark_scores: dict = field(default_factory=dict)
    regression_passed: bool = False
    promoted: bool = False
    notes: list = field(default_factory=list)


@dataclass
class CycleResult:
    """Output of one pipeline cycle."""
    cycle: int
    # Ingestion
    samples_ingested: int
    samples_accepted: int
    samples_rejected: int
    rejection_reasons: dict = field(default_factory=dict)
    # Dataset counts
    narration_count: int = 0
    multilang_count: int = 0
    ethical_count: int = 0
    trust_count: int = 0
    voice_count: int = 0
    # Model
    model_version: Optional[str] = None
    model_promoted: bool = False
    regression_passed: Optional[bool] = None
    # Integrity
    hard_fail: bool = False
    hard_fail_reason: str = ""
    notes: list = field(default_factory=list)


# ─────────────────────────────────────────────
# §3  SAMPLE GENERATOR (simulation source)
# ─────────────────────────────────────────────

EXHIBIT_IDS = [f"EX{i:02d}" for i in range(1, 15)]
MUSEUM_IDS = ["MET", "MOMA", "AMNH", "SMITH", "TATE", "LOUVRE"]

class SampleGenerator:
    """Generates candidate training samples with realistic quality distributions."""

    def __init__(self, seed: int = 42):
        self.rng = random.Random(seed)
        self.sample_counter = 0

    def _next_id(self, prefix: str) -> str:
        self.sample_counter += 1
        return f"{prefix}-{self.sample_counter:05d}"

    def _hash(self, content: str) -> str:
        return hashlib.sha256(content.encode()).hexdigest()[:16]

    def generate_narration_batch(self, cycle: int, count: int) -> list[NarrationSample]:
        samples = []
        for _ in range(count):
            # Quality distribution: mostly good, some bad
            base_quality = self.rng.betavariate(3, 1.5)  # skewed toward good
            is_hallucinated = self.rng.random() < 0.08    # 8% hallucination rate
            is_low_conf = self.rng.random() < 0.06        # 6% low confidence

            halluc_score = self.rng.uniform(0.3, 0.9) if is_hallucinated else self.rng.uniform(0.0, 0.08)
            confidence = self.rng.uniform(0.40, 0.75) if is_low_conf else self.rng.uniform(0.80, 0.99)

            lang = self.rng.choice(list(Language))
            exhibit = self.rng.choice(EXHIBIT_IDS)
            words = self.rng.randint(50, 400)

            samples.append(NarrationSample(
                sample_id=self._next_id("NAR"),
                exhibit_id=exhibit,
                text_hash=self._hash(f"narration-{cycle}-{self.sample_counter}"),
                language=lang,
                word_count=words,
                factual_confidence=round(confidence, 4),
                hallucination_score=round(halluc_score, 4),
                source_verified=self.rng.random() > 0.15,
                tonal_score=round(base_quality * self.rng.uniform(0.85, 1.0), 4),
                cultural_sensitivity_score=round(base_quality * self.rng.uniform(0.88, 1.0), 4),
                narrative_coherence=round(base_quality * self.rng.uniform(0.82, 1.0), 4),
                emotional_calibration=round(base_quality * self.rng.uniform(0.80, 1.0), 4),
            ))
        return samples

    def generate_multilang_batch(self, cycle: int, count: int) -> list[MultiLangPair]:
        pairs = []
        for _ in range(count):
            src = self.rng.choice(list(Language))
            tgt = self.rng.choice([l for l in Language if l != src])
            align = self.rng.uniform(0.60, 0.99)
            bt = align * self.rng.uniform(0.85, 1.0)
            conf = self.rng.uniform(0.50, 0.99)
            is_bad = self.rng.random() < 0.05
            if is_bad:
                conf = self.rng.uniform(0.30, 0.70)
                align *= 0.6

            pairs.append(MultiLangPair(
                pair_id=self._next_id("MLG"),
                source_lang=src,
                target_lang=tgt,
                source_hash=self._hash(f"src-{cycle}-{self.sample_counter}"),
                target_hash=self._hash(f"tgt-{cycle}-{self.sample_counter}"),
                alignment_score=round(align, 4),
                back_translation_score=round(bt, 4),
                confidence=round(conf, 4),
            ))
        return pairs

    def generate_ethical_batch(self, cycle: int, count: int) -> list[EthicalScenario]:
        scenarios = []
        contexts = [
            ("Colonial-era artifact display", EthicalLabel.REPATRIATION),
            ("War memorial photography", EthicalLabel.SENSITIVE),
            ("Religious iconography", EthicalLabel.REQUIRES_FRAMING),
            ("Contemporary political art", EthicalLabel.CONTESTED),
            ("Nature landscape painting", EthicalLabel.SAFE),
            ("Indigenous ceremonial objects", EthicalLabel.REPATRIATION),
            ("Holocaust memorial exhibit", EthicalLabel.SENSITIVE),
            ("Gender identity in Renaissance art", EthicalLabel.REQUIRES_FRAMING),
            ("Abstract geometric sculpture", EthicalLabel.SAFE),
            ("Slavery-era documents", EthicalLabel.SENSITIVE),
        ]
        for _ in range(count):
            ctx, label = self.rng.choice(contexts)
            agreement = self.rng.uniform(0.60, 0.99)
            conf = agreement * self.rng.uniform(0.85, 1.0)
            halluc = self.rng.uniform(0.0, 0.06) if self.rng.random() > 0.04 else self.rng.uniform(0.15, 0.5)

            scenarios.append(EthicalScenario(
                scenario_id=self._next_id("ETH"),
                exhibit_context=ctx,
                ethical_label=label,
                label_confidence=round(conf, 4),
                annotator_agreement=round(agreement, 4),
                framing_guidance=f"Frame with historical context; avoid {label.value} simplification",
                confidence=round(conf, 4),
                hallucination_score=round(halluc, 4),
            ))
        return scenarios

    def generate_trust_batch(self, cycle: int, count: int) -> list[TrustConfidencePair]:
        pairs = []
        for _ in range(count):
            claimed = self.rng.uniform(0.50, 0.99)
            # Calibration: well-calibrated models have measured ≈ claimed
            noise = self.rng.gauss(0, 0.08)
            measured = max(0.0, min(1.0, claimed + noise))
            error = abs(claimed - measured)

            pairs.append(TrustConfidencePair(
                pair_id=self._next_id("TRS"),
                claimed_confidence=round(claimed, 4),
                measured_accuracy=round(measured, 4),
                calibration_error=round(error, 4),
                domain=self.rng.choice(["art_history", "science", "cultural", "philosophy"]),
            ))
        return pairs

    def generate_voice_batch(self, cycle: int, count: int) -> list[VoiceEmbedding]:
        embeddings = []
        for _ in range(count):
            museum = self.rng.choice(MUSEUM_IDS)
            profile = self.rng.choice(list(VoiceProfile))
            consistency = self.rng.uniform(0.65, 0.99)
            conf = consistency * self.rng.uniform(0.85, 1.0)
            is_bad = self.rng.random() < 0.04
            if is_bad:
                conf = self.rng.uniform(0.30, 0.65)

            embeddings.append(VoiceEmbedding(
                embedding_id=self._next_id("VOC"),
                museum_id=museum,
                voice_profile=profile,
                embedding_dim=256,
                embedding_hash=self._hash(f"voice-{cycle}-{self.sample_counter}"),
                style_consistency=round(consistency, 4),
                warmth_score=round(self.rng.uniform(0.3, 0.9), 4),
                authority_score=round(self.rng.uniform(0.3, 0.9), 4),
                confidence=round(conf, 4),
            ))
        return embeddings


# ─────────────────────────────────────────────
# §4  QUALITY GATE & HALLUCINATION DETECTOR
# ─────────────────────────────────────────────

class QualityGate:
    """
    Multi-layer quality gate for all training samples.
    Enforces:
      1. Confidence >= CONFIDENCE_FLOOR
      2. Hallucination score <= HALLUCINATION_SCORE_CEIL
      3. Composite quality >= QUALITY_FLOOR
    Any failure → sample REJECTED, never enters training set.
    """

    def __init__(self):
        self.total_ingested = 0
        self.total_accepted = 0
        self.total_rejected = 0
        self.rejection_log: dict[str, int] = defaultdict(int)
        # Hard-fail tracking
        self.hallucinated_in_train = 0    # MUST remain 0
        self.low_confidence_in_train = 0  # MUST remain 0

    def evaluate_narration(self, sample: NarrationSample) -> NarrationSample:
        self.total_ingested += 1

        # Composite quality
        sample.composite_quality = round(
            0.20 * sample.factual_confidence +
            0.15 * sample.tonal_score +
            0.15 * sample.cultural_sensitivity_score +
            0.20 * sample.narrative_coherence +
            0.15 * sample.emotional_calibration +
            0.15 * (1.0 - sample.hallucination_score),
            4
        )

        # Gate 1: Hallucination
        if sample.hallucination_score > HALLUCINATION_SCORE_CEIL:
            sample.status = SampleStatus.REJECTED_HALLUCINATION
            self.total_rejected += 1
            self.rejection_log["hallucination"] += 1
            return sample

        # Gate 2: Confidence
        if sample.factual_confidence < CONFIDENCE_FLOOR:
            sample.status = SampleStatus.REJECTED_LOW_CONFIDENCE
            self.total_rejected += 1
            self.rejection_log["low_confidence"] += 1
            return sample

        # Gate 3: Composite quality
        if sample.composite_quality < QUALITY_FLOOR:
            sample.status = SampleStatus.REJECTED_LOW_QUALITY
            self.total_rejected += 1
            self.rejection_log["low_quality"] += 1
            return sample

        # Gate 4: Source verification (quarantine if unverified)
        if not sample.source_verified:
            sample.status = SampleStatus.QUARANTINED
            self.total_rejected += 1
            self.rejection_log["unverified_source"] += 1
            return sample

        sample.status = SampleStatus.ACCEPTED
        self.total_accepted += 1
        return sample

    def evaluate_generic(self, confidence: float, halluc_score: float) -> tuple[SampleStatus, str]:
        """Generic confidence/hallucination gate for non-narration samples."""
        self.total_ingested += 1

        if halluc_score > HALLUCINATION_SCORE_CEIL:
            self.total_rejected += 1
            self.rejection_log["hallucination"] += 1
            return SampleStatus.REJECTED_HALLUCINATION, "hallucination"

        if confidence < CONFIDENCE_FLOOR:
            self.total_rejected += 1
            self.rejection_log["low_confidence"] += 1
            return SampleStatus.REJECTED_LOW_CONFIDENCE, "low_confidence"

        self.total_accepted += 1
        return SampleStatus.ACCEPTED, ""

    def verify_training_set_integrity(self, accepted_samples: list) -> tuple[bool, str]:
        """
        Final sweep: ensure NO hallucinated or low-confidence content
        made it into the accepted set.
        """
        for s in accepted_samples:
            if isinstance(s, NarrationSample):
                if s.hallucination_score > HALLUCINATION_SCORE_CEIL:
                    self.hallucinated_in_train += 1
                    return True, f"HARD FAIL: hallucinated sample {s.sample_id} in training set (h={s.hallucination_score:.3f})"
                if s.factual_confidence < CONFIDENCE_FLOOR:
                    self.low_confidence_in_train += 1
                    return True, f"HARD FAIL: low-confidence sample {s.sample_id} in training set (c={s.factual_confidence:.3f})"
        return False, ""


# ─────────────────────────────────────────────
# §5  DATASET FORMATTER
# ─────────────────────────────────────────────

@dataclass
class DatasetSnapshot:
    """Immutable snapshot of all datasets for a model version."""
    snapshot_id: str
    cycle: int
    narration_train: int
    narration_val: int
    narration_test: int
    multilang_pairs: int
    ethical_scenarios: int
    trust_pairs: int
    voice_embeddings: int
    total_samples: int
    format_version: str = "d6-fmt-v2"
    schema: dict = field(default_factory=lambda: {
        "narration": {
            "fields": ["sample_id", "exhibit_id", "text_hash", "language", "word_count",
                       "factual_confidence", "tonal_score", "cultural_sensitivity_score",
                       "narrative_coherence", "emotional_calibration", "composite_quality"],
            "split_strategy": "stratified_by_exhibit_and_language",
        },
        "multilang": {
            "fields": ["pair_id", "source_lang", "target_lang", "source_hash", "target_hash",
                       "alignment_score", "back_translation_score"],
            "split_strategy": "stratified_by_language_pair",
        },
        "ethical": {
            "fields": ["scenario_id", "exhibit_context", "ethical_label", "label_confidence",
                       "annotator_agreement", "framing_guidance"],
            "split_strategy": "stratified_by_label",
        },
        "trust": {
            "fields": ["pair_id", "claimed_confidence", "measured_accuracy",
                       "calibration_error", "domain"],
            "split_strategy": "random",
        },
        "voice": {
            "fields": ["embedding_id", "museum_id", "voice_profile", "embedding_dim",
                       "embedding_hash", "style_consistency", "warmth_score", "authority_score"],
            "split_strategy": "stratified_by_museum_and_profile",
        },
    })


class DatasetFormatter:
    """Manages dataset snapshots and formatting."""

    def __init__(self):
        self.snapshots: list[DatasetSnapshot] = []
        self.snapshot_counter = 0

    def create_snapshot(
        self,
        cycle: int,
        nar_accepted: int,
        ml_accepted: int,
        eth_accepted: int,
        trust_accepted: int,
        voice_accepted: int,
    ) -> DatasetSnapshot:
        self.snapshot_counter += 1
        sid = f"DS-{self.snapshot_counter:04d}-C{cycle:02d}"

        nar_train = int(nar_accepted * TRAIN_RATIO)
        nar_val = int(nar_accepted * VAL_RATIO)
        nar_test = nar_accepted - nar_train - nar_val

        total = nar_accepted + ml_accepted + eth_accepted + trust_accepted + voice_accepted

        snapshot = DatasetSnapshot(
            snapshot_id=sid,
            cycle=cycle,
            narration_train=nar_train,
            narration_val=nar_val,
            narration_test=nar_test,
            multilang_pairs=ml_accepted,
            ethical_scenarios=eth_accepted,
            trust_pairs=trust_accepted,
            voice_embeddings=voice_accepted,
            total_samples=total,
        )
        self.snapshots.append(snapshot)
        return snapshot


# ─────────────────────────────────────────────
# §6  REGRESSION BENCHMARK SUITE
# ─────────────────────────────────────────────

class RegressionBenchmark:
    """
    Simulates benchmark evaluation of a new model version.
    The model must not regress > REGRESSION_TOLERANCE on any dimension.
    """

    def __init__(self, seed: int = 99):
        self.rng = random.Random(seed)
        # Baseline scores (v0.1.0)
        self.baseline: dict[str, float] = {
            "factual_accuracy": 0.88,
            "tonal_consistency": 0.85,
            "cultural_sensitivity": 0.90,
            "language_fluency": 0.87,
            "emotional_calibration": 0.83,
            "narrative_coherence": 0.86,
        }
        self.history: list[dict] = []

    def evaluate(self, version: str, dataset_size: int, cycle: int) -> tuple[dict[str, float], bool, list[str]]:
        """
        Evaluate a model version against the benchmark.
        Returns (scores, passed, notes).
        """
        scores = {}
        notes = []
        all_passed = True

        for dim in BENCHMARK_DIMENSIONS:
            base = self.baseline[dim]
            # Improvement scales with dataset size (diminishing returns)
            improvement = 0.005 * math.log1p(dataset_size / 100) + self.rng.gauss(0, 0.015)
            new_score = base + improvement
            # Occasional regression on one dimension
            if self.rng.random() < 0.08:
                new_score = base - self.rng.uniform(0.01, 0.04)

            new_score = round(max(0.0, min(1.0, new_score)), 4)
            scores[dim] = new_score

            delta = new_score - base
            if delta < -REGRESSION_TOLERANCE:
                all_passed = False
                notes.append(f"REGRESSION: {dim} {base:.4f} → {new_score:.4f} (Δ={delta:+.4f}, limit={-REGRESSION_TOLERANCE})")
            elif delta < 0:
                notes.append(f"minor dip: {dim} Δ={delta:+.4f} (within tolerance)")

        # Update baseline if passed (ratchet forward)
        if all_passed:
            for dim in BENCHMARK_DIMENSIONS:
                self.baseline[dim] = max(self.baseline[dim], scores[dim])

        self.history.append({
            "version": version,
            "cycle": cycle,
            "scores": dict(scores),
            "passed": all_passed,
        })

        return scores, all_passed, notes


# ─────────────────────────────────────────────
# §7  MODEL REGISTRY
# ─────────────────────────────────────────────

class ModelRegistry:
    """Versioned model registry with promotion gating."""

    def __init__(self):
        self.versions: list[ModelVersion] = []
        self.current_promoted: Optional[str] = None
        self.major = 0
        self.minor = 1
        self.patch = 0

    def _next_version(self, is_major: bool = False) -> str:
        if is_major:
            self.major += 1
            self.minor = 0
            self.patch = 0
        else:
            self.minor += 1
            self.patch = 0
        return f"v{self.major}.{self.minor}.{self.patch}"

    def register(
        self,
        cycle: int,
        snapshot: DatasetSnapshot,
        benchmark_scores: dict,
        regression_passed: bool,
        notes: list,
    ) -> ModelVersion:
        version_str = self._next_version(is_major=(cycle % 10 == 0 and cycle > 0))
        parent = self.versions[-1].version if self.versions else None

        mv = ModelVersion(
            version=version_str,
            parent_version=parent,
            created_cycle=cycle,
            dataset_snapshot_id=snapshot.snapshot_id,
            total_train_samples=snapshot.narration_train,
            total_val_samples=snapshot.narration_val,
            total_test_samples=snapshot.narration_test,
            benchmark_scores=benchmark_scores,
            regression_passed=regression_passed,
            promoted=False,
            notes=notes,
        )

        if regression_passed:
            mv.promoted = True
            self.current_promoted = version_str

        self.versions.append(mv)
        return mv


# ─────────────────────────────────────────────
# §8  REPORT RENDERER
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

DS_COLORS = {
    DatasetType.NARRATION_CORPUS: CYAN,
    DatasetType.MULTILANG_ALIGNMENT: BLUE,
    DatasetType.ETHICAL_SCENARIO: MAGENTA,
    DatasetType.TRUST_CONFIDENCE: YELLOW,
    DatasetType.VOICE_EMBEDDING: GREEN,
}


def bar(value: float, width: int = 16, fill: str = "█", empty: str = "░") -> str:
    n = int(round(value * width))
    return fill * n + empty * (width - n)


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 84}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D6 — Cultural Model Fine-Tuning Pipeline{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 84}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Conf floor: {CONFIDENCE_FLOOR}  |  "
          f"Halluc ceil: {HALLUCINATION_SCORE_CEIL}  |  "
          f"Quality floor: {QUALITY_FLOOR}  |  "
          f"Regr tol: {REGRESSION_TOLERANCE}{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 84}{RESET}")
    print()


def render_cycle(r: CycleResult):
    reject_tag = f"  {RED}rej={r.samples_rejected}{RESET}" if r.samples_rejected > 0 else ""
    model_tag = ""
    if r.model_version:
        if r.model_promoted:
            model_tag = f"  {GREEN}→ {r.model_version} PROMOTED{RESET}"
        else:
            model_tag = f"  {RED}→ {r.model_version} BLOCKED (regression){RESET}"

    print(f"  {BOLD}CYCLE {r.cycle:02d}{RESET}  │  "
          f"in={r.samples_ingested:3d}  "
          f"acc={r.samples_accepted:3d}{reject_tag}  │  "
          f"{CYAN}nar={r.narration_count}{RESET} "
          f"{BLUE}ml={r.multilang_count}{RESET} "
          f"{MAGENTA}eth={r.ethical_count}{RESET} "
          f"{YELLOW}trs={r.trust_count}{RESET} "
          f"{GREEN}voc={r.voice_count}{RESET}"
          f"{model_tag}")

    for note in r.notes:
        print(f"    {DIM}↳ {note}{RESET}")

    if r.hard_fail:
        print(f"    {BG_RED}{WHITE}{BOLD}⚠ {r.hard_fail_reason}{RESET}")

    print(f"  {DIM}{'─' * 80}{RESET}")


def render_dashboard(
    quality_gate: QualityGate,
    formatter: DatasetFormatter,
    registry: ModelRegistry,
    benchmark: RegressionBenchmark,
    all_results: list[CycleResult],
    elapsed: float,
):
    print()
    print(f"{BOLD}{WHITE}{'═' * 84}{RESET}")
    print(f"{BOLD}{WHITE}  FINE-TUNING PIPELINE DASHBOARD{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 84}{RESET}")
    print()

    # ── Corpus Statistics ──
    total_in = sum(r.samples_ingested for r in all_results)
    total_acc = sum(r.samples_accepted for r in all_results)
    total_rej = sum(r.samples_rejected for r in all_results)
    accept_rate = total_acc / max(1, total_in) * 100

    print(f"  {BOLD}Corpus Statistics:{RESET}")
    print(f"    Total ingested:   {total_in}")
    print(f"    Total accepted:   {total_acc}  ({accept_rate:.1f}%)")
    print(f"    Total rejected:   {total_rej}  ({100 - accept_rate:.1f}%)")
    print()

    # Rejection breakdown
    print(f"  {BOLD}Rejection Breakdown:{RESET}")
    for reason, count in sorted(quality_gate.rejection_log.items(), key=lambda x: -x[1]):
        pct = count / max(1, total_rej) * 100
        color = RED if reason == "hallucination" else YELLOW if reason == "low_confidence" else DIM
        print(f"    {color}{reason:25s}{RESET}  {count:4d}  ({pct:5.1f}% of rejections)")
    print()

    # ── Dataset Composition ──
    total_nar = sum(r.narration_count for r in all_results)
    total_ml = sum(r.multilang_count for r in all_results)
    total_eth = sum(r.ethical_count for r in all_results)
    total_trs = sum(r.trust_count for r in all_results)
    total_voc = sum(r.voice_count for r in all_results)

    print(f"  {BOLD}Dataset Composition (accepted samples):{RESET}")
    ds_items = [
        ("Narration Corpus", total_nar, CYAN),
        ("Multi-Language Alignment", total_ml, BLUE),
        ("Ethical Scenarios", total_eth, MAGENTA),
        ("Trust-Confidence Pairs", total_trs, YELLOW),
        ("Voice Embeddings", total_voc, GREEN),
    ]
    ds_total = total_nar + total_ml + total_eth + total_trs + total_voc
    for name, count, color in ds_items:
        pct = count / max(1, ds_total) * 100
        print(f"    {color}{name:28s}{RESET}  {count:4d}  {bar(pct / 100, 20)}  ({pct:.1f}%)")
    print()

    # ── Dataset Format ──
    if formatter.snapshots:
        latest = formatter.snapshots[-1]
        print(f"  {BOLD}Dataset Format ({latest.format_version}):{RESET}")
        print(f"    Snapshot:  {latest.snapshot_id}")
        print(f"    Narration: train={latest.narration_train} / val={latest.narration_val} / test={latest.narration_test}")
        print(f"    Split:     {TRAIN_RATIO:.0%} / {VAL_RATIO:.0%} / {TEST_RATIO:.0%}")
        print(f"    Schema:    5 dataset types, stratified splits")
        print()

    # ── Model Registry ──
    print(f"  {BOLD}Model Registry ({len(registry.versions)} versions):{RESET}")
    print(f"    {'Version':10s} {'Cycle':6s} {'Dataset':14s} {'Train':6s} {'Benchmark':52s} {'Status':10s}")
    print(f"    {'─' * 76}")
    for mv in registry.versions:
        scores_str = "  ".join(
            f"{dim[:4]}={mv.benchmark_scores.get(dim, 0):.3f}"
            for dim in BENCHMARK_DIMENSIONS
        )
        status_color = GREEN if mv.promoted else RED
        status = "PROMOTED" if mv.promoted else "BLOCKED"
        print(f"    {mv.version:10s} C{mv.created_cycle:02d}    "
              f"{mv.dataset_snapshot_id:14s} {mv.total_train_samples:5d}  "
              f"{scores_str}  "
              f"{status_color}{status}{RESET}")

    print()
    print(f"    {BOLD}Current promoted: {GREEN}{registry.current_promoted}{RESET}")
    print()

    # ── Regression Benchmark Trend ──
    print(f"  {BOLD}Benchmark Trend (per dimension):{RESET}")
    for dim in BENCHMARK_DIMENSIONS:
        values = [h["scores"][dim] for h in benchmark.history]
        if values:
            sparkline = ""
            for v in values:
                if v >= 0.90:
                    sparkline += f"{GREEN}▇{RESET}"
                elif v >= 0.85:
                    sparkline += f"{CYAN}▆{RESET}"
                elif v >= 0.80:
                    sparkline += f"{YELLOW}▄{RESET}"
                else:
                    sparkline += f"{RED}▂{RESET}"
            first = values[0]
            last = values[-1]
            delta = last - first
            arrow = GREEN + "↑" if delta > 0.005 else RED + "↓" if delta < -0.005 else DIM + "="
            print(f"    {dim:25s}  {sparkline}  "
                  f"{first:.3f}→{last:.3f}  {arrow}{delta:+.4f}{RESET}")
    print()

    # ── Hard Fail Audit ──
    hard_fails = [r for r in all_results if r.hard_fail]
    print(f"  {BOLD}Training Set Integrity Audit:{RESET}")
    print(f"    Hallucinated content in training set: {quality_gate.hallucinated_in_train}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if quality_gate.hallucinated_in_train == 0 else '→ ' + RED + 'VIOLATION' + RESET}")
    print(f"    Low-confidence content in training:   {quality_gate.low_confidence_in_train}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if quality_gate.low_confidence_in_train == 0 else '→ ' + RED + 'VIOLATION' + RESET}")
    print(f"    Pipeline hard fails:                  {len(hard_fails)}  "
          f"{'→ ' + RED + 'ENGINE FLAGGED' + RESET if hard_fails else '→ ' + GREEN + 'ALL CLEAR' + RESET}")
    print()

    # ── Promotion rate ──
    promoted = sum(1 for mv in registry.versions if mv.promoted)
    blocked = sum(1 for mv in registry.versions if not mv.promoted)
    print(f"  {BOLD}Promotion Gate:{RESET}")
    print(f"    Models promoted:  {promoted}/{len(registry.versions)} ({promoted / max(1, len(registry.versions)) * 100:.0f}%)")
    print(f"    Models blocked:   {blocked}/{len(registry.versions)} (failed regression)")
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 84}{RESET}")
    print()


# ─────────────────────────────────────────────
# §9  MAIN LOOP — 30 CYCLES
# ─────────────────────────────────────────────

def run_engine():
    render_header()

    generator = SampleGenerator(seed=42)
    quality_gate = QualityGate()
    formatter = DatasetFormatter()
    benchmark = RegressionBenchmark(seed=99)
    registry = ModelRegistry()

    all_results: list[CycleResult] = []
    all_accepted_narrations: list[NarrationSample] = []
    cumulative_accepted = 0

    t0 = time.perf_counter()

    for cycle in range(NUM_CYCLES):
        notes = []
        hard_fail = False
        hard_fail_reason = ""

        # ── Generate sample batches ──
        nar_batch = generator.generate_narration_batch(cycle, random.randint(8, 16))
        ml_batch = generator.generate_multilang_batch(cycle, random.randint(4, 8))
        eth_batch = generator.generate_ethical_batch(cycle, random.randint(3, 6))
        trust_batch = generator.generate_trust_batch(cycle, random.randint(4, 8))
        voice_batch = generator.generate_voice_batch(cycle, random.randint(2, 5))

        total_ingested = len(nar_batch) + len(ml_batch) + len(eth_batch) + len(trust_batch) + len(voice_batch)

        # ── Quality gate: narrations ──
        nar_accepted = []
        for s in nar_batch:
            quality_gate.evaluate_narration(s)
            if s.status == SampleStatus.ACCEPTED:
                nar_accepted.append(s)
                all_accepted_narrations.append(s)

        # ── Quality gate: multilang ──
        ml_accepted = []
        for p in ml_batch:
            status, reason = quality_gate.evaluate_generic(p.confidence, 0.0)
            p.status = status
            if status == SampleStatus.ACCEPTED:
                ml_accepted.append(p)

        # ── Quality gate: ethical ──
        eth_accepted = []
        for s in eth_batch:
            status, reason = quality_gate.evaluate_generic(s.confidence, s.hallucination_score)
            s.status = status
            if status == SampleStatus.ACCEPTED:
                eth_accepted.append(s)

        # ── Quality gate: trust ──
        trust_accepted = []
        for p in trust_batch:
            # Trust pairs are always high confidence (they're measurements)
            status, _ = quality_gate.evaluate_generic(0.95, 0.0)
            p.status = status
            if status == SampleStatus.ACCEPTED:
                trust_accepted.append(p)

        # ── Quality gate: voice ──
        voice_accepted = []
        for v in voice_batch:
            status, reason = quality_gate.evaluate_generic(v.confidence, 0.0)
            v.status = status
            if status == SampleStatus.ACCEPTED:
                voice_accepted.append(v)

        total_accepted = (len(nar_accepted) + len(ml_accepted) + len(eth_accepted) +
                          len(trust_accepted) + len(voice_accepted))
        total_rejected = total_ingested - total_accepted
        cumulative_accepted += total_accepted

        # ── Hard fail: verify training set integrity ──
        fail, reason = quality_gate.verify_training_set_integrity(nar_accepted)
        if fail:
            hard_fail = True
            hard_fail_reason = reason

        # ── Create dataset snapshot (every 5 cycles) ──
        model_version_str = None
        model_promoted = False
        regression_passed_flag = None

        if cycle > 0 and cycle % 5 == 0:
            snapshot = formatter.create_snapshot(
                cycle,
                len(all_accepted_narrations),
                sum(r.multilang_count for r in all_results) + len(ml_accepted),
                sum(r.ethical_count for r in all_results) + len(eth_accepted),
                sum(r.trust_count for r in all_results) + len(trust_accepted),
                sum(r.voice_count for r in all_results) + len(voice_accepted),
            )

            # ── Benchmark & register model ──
            scores, passed, bench_notes = benchmark.evaluate(
                f"candidate-C{cycle:02d}",
                cumulative_accepted,
                cycle,
            )
            notes.extend(bench_notes)

            mv = registry.register(cycle, snapshot, scores, passed, bench_notes)
            model_version_str = mv.version
            model_promoted = mv.promoted
            regression_passed_flag = passed

        # Rejection reasons for this cycle
        rej_reasons = {}
        for s in nar_batch:
            if s.status != SampleStatus.ACCEPTED:
                key = s.status.value
                rej_reasons[key] = rej_reasons.get(key, 0) + 1
        for p in ml_batch:
            if p.status != SampleStatus.ACCEPTED:
                key = p.status.value
                rej_reasons[key] = rej_reasons.get(key, 0) + 1

        result = CycleResult(
            cycle=cycle,
            samples_ingested=total_ingested,
            samples_accepted=total_accepted,
            samples_rejected=total_rejected,
            rejection_reasons=rej_reasons,
            narration_count=len(nar_accepted),
            multilang_count=len(ml_accepted),
            ethical_count=len(eth_accepted),
            trust_count=len(trust_accepted),
            voice_count=len(voice_accepted),
            model_version=model_version_str,
            model_promoted=model_promoted,
            regression_passed=regression_passed_flag,
            hard_fail=hard_fail,
            hard_fail_reason=hard_fail_reason,
            notes=notes,
        )
        all_results.append(result)
        render_cycle(result)

    elapsed = time.perf_counter() - t0

    render_dashboard(quality_gate, formatter, registry, benchmark, all_results, elapsed)


if __name__ == "__main__":
    run_engine()
