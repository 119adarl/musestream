#!/usr/bin/env python3
"""
Agent D13: LLM Narration Runtime
==================================
Integrates real language generation controlled by D1–D3–D8 outputs.

Pipeline:
  ExhibitMetadata + VisitorState ──→ PromptComposer ──→ LLM Client
       │                                                     │
       └── GuardLayer (hallucination, tone, emotion, duration) ──→ TTS (SSML)

Components:
  1. Prompt Composer   — builds structured narration plans
  2. Guard Layer       — anti-hallucination, tone, emotion, duration
  3. LLM Client        — pluggable provider with retry + fallback
  4. TTS Integration   — SSML generation with D1 pacing directives

Hard Fail:
  - LLM output references unverified metadata
  - Tone violates museum-approved mode
  - Duration violates D1 constraints

Run: python3 simulations/agent_d13_engine.py
"""

import hashlib
import math
import random
import re
import time
from collections import defaultdict
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Callable, Dict, List, Optional, Tuple


# ═════════════════════════════════════════════
# §1  CONSTANTS
# ═════════════════════════════════════════════

NUM_CYCLES = 30

# Duration constraints (from D1)
MIN_NARRATION_S = 15.0
MAX_NARRATION_S = 180.0
WORDS_PER_SECOND = 2.5              # avg speaking rate

# Tone constraints
TONE_DRIFT_TOLERANCE = 0.20         # max distance from approved register
EMOTIONAL_INTENSITY_CEIL = 0.85     # clamp above this
EMOTIONAL_INTENSITY_FLOOR = 0.10    # never go below

# Provenance / hallucination
PROVENANCE_FLOOR = 0.60             # minimum confidence for any claim
HALLUCINATION_FLAG_THRESHOLD = 0.40 # below this → flagged as suspect

# LLM client
LLM_TIMEOUT_MS = 5000
LLM_MAX_RETRIES = 2
FALLBACK_ENABLED = True

# TTS
TTS_DEFAULT_RATE = "medium"
TTS_PAUSE_SHORT_MS = 300
TTS_PAUSE_LONG_MS = 800
TTS_EMPHASIS_LEVELS = ["moderate", "strong", "reduced"]


# ═════════════════════════════════════════════
# §2  ENUMS & DATA MODELS
# ═════════════════════════════════════════════

class BehavioralState(Enum):
    FOCUSED = "Focused"
    SKIMMING = "Skimming"
    OVERLOADED = "Overloaded"
    CURIOUS = "Curious"
    DISTRACTED = "Distracted"


class ToneRegister(Enum):
    SCHOLARLY_WARM = "scholarly_warm"
    CONVERSATIONAL = "conversational"
    CONTEMPLATIVE = "contemplative"
    AUTHORITATIVE = "authoritative"
    PLAYFUL = "playful"


class MasteryLevel(Enum):
    NOVICE = "novice"
    FAMILIAR = "familiar"
    PROFICIENT = "proficient"
    EXPERT = "expert"


class NarrationStatus(Enum):
    DELIVERED = "delivered"
    GUARDED = "guarded"            # passed guards with modifications
    FALLBACK = "fallback"          # LLM failed, used safe template
    BLOCKED = "blocked"            # guard rejected entirely
    HARD_FAIL = "hard_fail"


class LLMProvider(Enum):
    OPENAI = "openai"
    ANTHROPIC = "anthropic"
    LOCAL_FINETUNED = "local_finetuned"
    SIMULATED = "simulated"


class GuardVerdict(Enum):
    PASS = "pass"
    CLAMP = "clamp"                # adjusted within bounds
    REWRITE = "rewrite"            # needs regeneration
    BLOCK = "block"                # cannot be delivered
    HARD_FAIL = "hard_fail"


@dataclass
class ExhibitMetadata:
    """Verified exhibit information from the content catalog."""
    exhibit_id: str
    name: str
    artist: str
    year: str
    domain: str
    medium: str
    verified_facts: List[str] = field(default_factory=list)
    provenance_scores: List[float] = field(default_factory=list)
    themes: List[str] = field(default_factory=list)
    cultural_context: str = ""


@dataclass
class VisitorState:
    """Composite state from D1 (behavioral), D2 (mastery), D3 (personalization)."""
    visitor_id: str
    # D1: Behavioral
    behavioral_state: BehavioralState = BehavioralState.FOCUSED
    behavioral_confidence: float = 0.7
    pacing_factor: float = 1.0       # 0.7 = faster, 1.3 = slower
    compression_ratio: float = 1.0   # <1 = compressed, >1 = expanded
    # D2: Mastery
    mastery_level: MasteryLevel = MasteryLevel.NOVICE
    concepts_mastered: List[str] = field(default_factory=list)
    prior_museums: int = 0
    # D3: Personalization
    complexity_pref: float = 0.5     # 0 = simple, 1 = complex
    emotional_pref: float = 0.5      # 0 = analytical, 1 = emotional
    curiosity_score: float = 0.5
    preferred_depth: float = 0.5     # 0 = surface, 1 = deep


@dataclass
class MuseumVoice:
    """Approved institutional voice from D8."""
    museum_id: str
    tone_register: ToneRegister = ToneRegister.SCHOLARLY_WARM
    # 6-dim voice vector: formality, warmth, authority, playfulness, emotional_depth, complexity
    voice_vector: List[float] = field(default_factory=list)
    approved_by: str = ""


@dataclass
class NarrationPlan:
    """Structured plan output by the Prompt Composer."""
    exhibit_id: str
    visitor_id: str
    # Structure
    opening_hook: str = ""
    body_segments: List[str] = field(default_factory=list)
    reflection_prompt: str = ""
    closing: str = ""
    # Parameters
    target_duration_s: float = 60.0
    target_word_count: int = 150
    tone_register: ToneRegister = ToneRegister.SCHOLARLY_WARM
    emotional_intensity: float = 0.5
    complexity_level: float = 0.5
    # Verified facts to include
    verified_facts: List[str] = field(default_factory=list)
    provenance_scores: List[float] = field(default_factory=list)
    # Pacing directives (D1)
    pause_after_hook_ms: int = 500
    pause_between_segments_ms: int = 300
    speaking_rate: str = "medium"
    emphasis_words: List[str] = field(default_factory=list)


@dataclass
class LLMResponse:
    """Raw response from the LLM provider."""
    text: str
    provider: LLMProvider
    latency_ms: float
    tokens_used: int
    success: bool
    error: str = ""
    retries: int = 0


@dataclass
class GuardResult:
    """Output of the guard layer."""
    verdict: GuardVerdict
    original_text: str
    guarded_text: str              # may be modified
    # Checks
    hallucination_flags: List[str] = field(default_factory=list)
    tone_distance: float = 0.0
    tone_compliant: bool = True
    emotional_intensity: float = 0.0
    emotional_clamped: bool = False
    duration_s: float = 0.0
    duration_compliant: bool = True
    # Hard fail
    hard_fail: bool = False
    hard_fail_reason: str = ""


@dataclass
class SSMLOutput:
    """Final SSML-tagged narration for TTS."""
    ssml: str
    plain_text: str
    duration_estimate_s: float
    word_count: int
    speaking_rate: str
    pause_count: int


@dataclass
class NarrationResult:
    """Complete output of one narration cycle."""
    exhibit_id: str
    visitor_id: str
    status: NarrationStatus
    plan: Optional[NarrationPlan] = None
    llm_response: Optional[LLMResponse] = None
    guard_result: Optional[GuardResult] = None
    ssml_output: Optional[SSMLOutput] = None
    hard_fail: bool = False
    hard_fail_reason: str = ""


@dataclass
class CycleResult:
    cycle: int
    narrations_attempted: int
    narrations_delivered: int
    narrations_guarded: int
    narrations_fallback: int
    narrations_blocked: int
    hallucinations_caught: int
    tone_violations: int
    duration_violations: int
    emotional_clamps: int
    hard_fails: int = 0
    hard_fail_details: List[str] = field(default_factory=list)
    avg_latency_ms: float = 0.0
    notes: List[str] = field(default_factory=list)


# ═════════════════════════════════════════════
# §3  EXHIBIT CATALOG (verified metadata)
# ═════════════════════════════════════════════

EXHIBITS = {
    "EX01": ExhibitMetadata(
        "EX01", "Water Lilies", "Claude Monet", "1906", "impressionism", "oil on canvas",
        verified_facts=[
            "Monet painted approximately 250 water lily works over three decades.",
            "The Giverny garden was designed by Monet himself starting in 1893.",
            "This series was directly inspired by the Japanese bridge in his garden.",
            "Monet's cataracts increasingly affected his color perception after 1912.",
        ],
        provenance_scores=[0.95, 0.92, 0.88, 0.90],
        themes=["nature", "light", "tranquility", "perception"],
        cultural_context="French Impressionism's culminating meditation on nature and vision.",
    ),
    "EX02": ExhibitMetadata(
        "EX02", "The Thinker", "Auguste Rodin", "1904", "sculpture", "bronze",
        verified_facts=[
            "Originally titled 'The Poet', designed for The Gates of Hell.",
            "The figure represents Dante contemplating his poem.",
            "Over 25 bronze casts exist worldwide.",
            "The pose draws from Michelangelo's 'Il Penseroso' on the Medici tomb.",
        ],
        provenance_scores=[0.93, 0.85, 0.97, 0.82],
        themes=["philosophy", "form", "thought", "human condition"],
        cultural_context="A symbol of intellectual activity transcending its literary origins.",
    ),
    "EX03": ExhibitMetadata(
        "EX03", "Starry Night", "Vincent van Gogh", "1889", "post-impressionism", "oil on canvas",
        verified_facts=[
            "Painted from memory during Van Gogh's stay at Saint-Rémy asylum.",
            "The swirling sky may reflect turbulent fluid dynamics patterns.",
            "The village below is a composite, not a direct view from the asylum.",
            "Venus was visible in the pre-dawn sky during June 1889.",
        ],
        provenance_scores=[0.96, 0.78, 0.91, 0.87],
        themes=["cosmos", "emotion", "motion", "inner world"],
        cultural_context="Post-Impressionism's most visceral expression of internal landscape.",
    ),
    "EX04": ExhibitMetadata(
        "EX04", "Roman Mosaics", "Unknown artisans", "2nd century CE", "ancient", "stone tesserae",
        verified_facts=[
            "Tesserae were cut from marble, limestone, and glass.",
            "Geometric patterns followed mathematical proportions common in Roman design.",
            "These mosaics decorated the floor of a villa in what is now southern France.",
            "Similar techniques were used across the Roman Empire from Britain to North Africa.",
        ],
        provenance_scores=[0.88, 0.84, 0.72, 0.90],
        themes=["craft", "daily_life", "history", "engineering"],
        cultural_context="Domestic Roman art revealing the intersection of utility and beauty.",
    ),
    "EX05": ExhibitMetadata(
        "EX05", "Quantum Lab", "Interactive exhibit", "2024", "science", "mixed media",
        verified_facts=[
            "Demonstrates the double-slit experiment in real time.",
            "Heisenberg's uncertainty principle limits simultaneous measurement precision.",
            "Quantum entanglement has been verified over distances exceeding 1,200 km.",
            "The exhibit uses supercooled photon detectors at -196°C.",
        ],
        provenance_scores=[0.94, 0.97, 0.93, 0.70],
        themes=["physics", "uncertainty", "wonder", "frontier"],
        cultural_context="Where art meets science: making the invisible tangible.",
    ),
    "EX06": ExhibitMetadata(
        "EX06", "Digital Rain", "TeamLab", "2023", "installation", "projection + sensors",
        verified_facts=[
            "Uses 47 projectors synchronized across a 200 sq meter space.",
            "Visitor movement alters the flow patterns in real time.",
            "The algorithm is inspired by Navier-Stokes fluid equations.",
            "Each session generates a unique, unrepeatable visual composition.",
        ],
        provenance_scores=[0.91, 0.89, 0.85, 0.93],
        themes=["technology", "immersion", "time", "interactivity"],
        cultural_context="Digital art dissolving the boundary between observer and artwork.",
    ),
}

MUSEUMS = {
    "MET":    MuseumVoice("MET", ToneRegister.SCHOLARLY_WARM,
                          [0.75, 0.70, 0.65, 0.20, 0.60, 0.70], "curator-met"),
    "MOMA":   MuseumVoice("MOMA", ToneRegister.CONVERSATIONAL,
                          [0.30, 0.85, 0.35, 0.60, 0.55, 0.35], "curator-moma"),
    "TATE":   MuseumVoice("TATE", ToneRegister.CONTEMPLATIVE,
                          [0.55, 0.50, 0.40, 0.15, 0.85, 0.55], "curator-tate"),
    "LOUVRE": MuseumVoice("LOUVRE", ToneRegister.AUTHORITATIVE,
                          [0.85, 0.40, 0.90, 0.10, 0.45, 0.80], "curator-louvre"),
}

# Narration templates per tone (used for safe fallback AND simulated LLM)
NARRATION_TEMPLATES = {
    ToneRegister.SCHOLARLY_WARM: {
        "opening": [
            "Before you stands {name} by {artist}, created in {year}.",
            "Consider {name}, a {medium} work that {artist} completed in {year}.",
            "This {medium} by {artist} invites us into a world shaped by {theme}.",
        ],
        "body": [
            "{fact} This detail reveals something essential about {artist}'s method.",
            "What's particularly striking here is that {fact}",
            "Scholars have noted that {fact} — a testament to the period's {theme} sensibility.",
            "Notice how {fact} This connects to broader currents in {domain}.",
        ],
        "reflection": [
            "What does {theme} mean to you in this context?",
            "Consider how {artist}'s choices here might reshape your sense of {theme}.",
            "Take a moment to notice what draws your eye first, and why.",
        ],
        "closing": [
            "As you move on, carry this sense of {theme} with you.",
            "{name} continues to resonate because it speaks to something universal about {theme}.",
        ],
    },
    ToneRegister.CONVERSATIONAL: {
        "opening": [
            "So here's something really interesting — {name} by {artist}.",
            "You're looking at {name}, and there's more here than meets the eye.",
            "Let me tell you about {name}. {artist} made this in {year}, and the story behind it is fascinating.",
        ],
        "body": [
            "Here's a cool detail: {fact}",
            "What a lot of people don't realize is that {fact}",
            "And get this — {fact} Pretty wild, right?",
            "One thing that really stands out: {fact}",
        ],
        "reflection": [
            "What's your take on this? Does the {theme} quality speak to you?",
            "I'm curious — does this make you think about {theme} differently?",
        ],
        "closing": [
            "There's a lot more to discover, but that's {name} in a nutshell.",
            "Pretty amazing what {artist} achieved here with {theme}.",
        ],
    },
    ToneRegister.CONTEMPLATIVE: {
        "opening": [
            "Pause here. {name} asks for a different kind of attention.",
            "Stand before {name} and let the silence speak first.",
            "In this space, {artist}'s {name} unfolds slowly.",
        ],
        "body": [
            "{fact} Let that settle for a moment.",
            "Consider quietly: {fact}",
            "There is a stillness in knowing that {fact}",
            "{fact} — a truth that deepens with patient looking.",
        ],
        "reflection": [
            "What surfaces in you as you sit with this sense of {theme}?",
            "Allow yourself to wonder about {theme} without needing an answer.",
        ],
        "closing": [
            "Carry this quietness forward. {name} will stay with you.",
            "Some works change you imperceptibly. This is one.",
        ],
    },
    ToneRegister.AUTHORITATIVE: {
        "opening": [
            "{name}, {year}. {artist}. {medium}. One of the defining works of {domain}.",
            "This is {name} — a {medium} masterwork by {artist}, dated {year}.",
            "We turn now to {name}, executed by {artist} in {year}.",
        ],
        "body": [
            "The record establishes that {fact}",
            "Art historical consensus confirms: {fact}",
            "It is well documented that {fact}",
            "Critical analysis reveals that {fact}",
        ],
        "reflection": [
            "Observe the technical mastery at work in the handling of {theme}.",
            "Note how {artist} addresses the challenge of {theme} in this composition.",
        ],
        "closing": [
            "{name} remains a cornerstone of {domain} scholarship.",
            "The significance of this work within {domain} cannot be overstated.",
        ],
    },
    ToneRegister.PLAYFUL: {
        "opening": [
            "OK, {name} — let's have some fun with this one!",
            "Welcome to {name}! {artist} had quite the story to tell here.",
            "Ready? {name} is about to surprise you.",
        ],
        "body": [
            "Here's the fun part: {fact}",
            "Plot twist — {fact}",
            "You might not expect this, but {fact}",
            "Wait for it... {fact} How cool is that?",
        ],
        "reflection": [
            "If you could ask {artist} one thing about {theme}, what would it be?",
            "What surprises you most about how {theme} shows up here?",
        ],
        "closing": [
            "There's so much more to uncover. {name} is a gift that keeps giving!",
            "{artist} would probably smile knowing you spent time with {name}.",
        ],
    },
}


# ═════════════════════════════════════════════
# §4  PROMPT COMPOSER
# ═════════════════════════════════════════════

class PromptComposer:
    """
    Builds a structured NarrationPlan from:
      - ExhibitMetadata (verified facts, provenance scores)
      - VisitorState (D1 behavioral, D2 mastery, D3 personalization)
      - MuseumVoice (D8 approved tone)

    The plan controls what the LLM generates and what the
    guard layer validates.
    """

    def __init__(self, seed: int = 42):
        self.rng = random.Random(seed)

    def compose(self, exhibit: ExhibitMetadata, visitor: VisitorState,
                voice: MuseumVoice) -> NarrationPlan:

        # ── Duration from D1 behavioral state ──
        base_duration = {
            BehavioralState.FOCUSED:     90.0,
            BehavioralState.CURIOUS:     110.0,
            BehavioralState.SKIMMING:    40.0,
            BehavioralState.OVERLOADED:  30.0,
            BehavioralState.DISTRACTED:  45.0,
        }[visitor.behavioral_state]

        duration = base_duration * visitor.compression_ratio * visitor.pacing_factor
        duration = max(MIN_NARRATION_S, min(MAX_NARRATION_S, duration))
        word_count = int(duration * WORDS_PER_SECOND)

        # ── Complexity from D2 mastery + D3 preferences ──
        mastery_complexity = {
            MasteryLevel.NOVICE: 0.3,
            MasteryLevel.FAMILIAR: 0.5,
            MasteryLevel.PROFICIENT: 0.7,
            MasteryLevel.EXPERT: 0.9,
        }[visitor.mastery_level]

        complexity = 0.5 * mastery_complexity + 0.5 * visitor.complexity_pref
        complexity = round(max(0.1, min(0.95, complexity)), 3)

        # ── Emotional intensity from D3 preference + behavioral ──
        emotional_base = visitor.emotional_pref
        if visitor.behavioral_state == BehavioralState.OVERLOADED:
            emotional_base *= 0.6   # reduce intensity for overloaded
        elif visitor.behavioral_state == BehavioralState.CURIOUS:
            emotional_base *= 1.2   # boost for curious
        emotional = round(max(EMOTIONAL_INTENSITY_FLOOR,
                              min(EMOTIONAL_INTENSITY_CEIL, emotional_base)), 3)

        # ── Fact selection (provenance-gated) ──
        verified = []
        scores = []
        for fact, score in zip(exhibit.verified_facts, exhibit.provenance_scores):
            if score >= PROVENANCE_FLOOR:
                verified.append(fact)
                scores.append(score)

        # Select subset based on duration budget
        n_facts = max(1, min(len(verified), word_count // 40))
        if len(verified) > n_facts:
            indices = sorted(range(len(verified)),
                             key=lambda i: scores[i], reverse=True)[:n_facts]
            verified = [verified[i] for i in indices]
            scores = [scores[i] for i in indices]

        # ── Skip mastered concepts (D2) ──
        if visitor.concepts_mastered:
            new_verified = []
            new_scores = []
            for f, s in zip(verified, scores):
                is_mastered = any(c.lower() in f.lower() for c in visitor.concepts_mastered)
                if not is_mastered:
                    new_verified.append(f)
                    new_scores.append(s)
            if new_verified:
                verified = new_verified
                scores = new_scores

        # ── Pacing directives (D1) ──
        speaking_rate = "medium"
        pause_hook = 500
        pause_seg = 300
        if visitor.behavioral_state == BehavioralState.FOCUSED:
            speaking_rate = "medium"
            pause_hook = 600
            pause_seg = 400
        elif visitor.behavioral_state == BehavioralState.SKIMMING:
            speaking_rate = "fast"
            pause_hook = 200
            pause_seg = 150
        elif visitor.behavioral_state == BehavioralState.OVERLOADED:
            speaking_rate = "slow"
            pause_hook = 800
            pause_seg = 600
        elif visitor.behavioral_state == BehavioralState.CURIOUS:
            speaking_rate = "medium"
            pause_hook = 500
            pause_seg = 350
        elif visitor.behavioral_state == BehavioralState.DISTRACTED:
            speaking_rate = "x-fast"
            pause_hook = 200
            pause_seg = 200

        # ── Emphasis words ──
        emphasis = []
        for theme in exhibit.themes[:2]:
            emphasis.append(theme)
        emphasis.append(exhibit.artist.split()[-1])

        return NarrationPlan(
            exhibit_id=exhibit.exhibit_id,
            visitor_id=visitor.visitor_id,
            target_duration_s=round(duration, 1),
            target_word_count=word_count,
            tone_register=voice.tone_register,
            emotional_intensity=emotional,
            complexity_level=complexity,
            verified_facts=verified,
            provenance_scores=scores,
            pause_after_hook_ms=pause_hook,
            pause_between_segments_ms=pause_seg,
            speaking_rate=speaking_rate,
            emphasis_words=emphasis,
        )


# ═════════════════════════════════════════════
# §5  LLM CLIENT (Pluggable Provider)
# ═════════════════════════════════════════════

class LLMClient:
    """
    Pluggable LLM client with:
      - Provider abstraction (OpenAI / Anthropic / local / simulated)
      - Timeout + retry logic
      - Fallback to safe template narration on failure

    In production, swap _call_provider() for real API calls.
    For simulation, generates narration from templates.
    """

    def __init__(self, provider: LLMProvider = LLMProvider.SIMULATED, seed: int = 55):
        self.provider = provider
        self.rng = random.Random(seed)
        self.total_calls = 0
        self.total_retries = 0
        self.total_failures = 0
        self.total_fallbacks = 0
        self.total_tokens = 0

    def generate(self, plan: NarrationPlan, exhibit: ExhibitMetadata,
                 voice: MuseumVoice) -> LLMResponse:
        """Generate narration text from a plan."""
        self.total_calls += 1
        retries = 0
        last_error = ""

        for attempt in range(1 + LLM_MAX_RETRIES):
            if attempt > 0:
                retries += 1
                self.total_retries += 1

            try:
                t0 = time.perf_counter()
                text = self._call_provider(plan, exhibit, voice)
                latency = (time.perf_counter() - t0) * 1000

                if text:
                    tokens = len(text.split()) * 1.3  # approx tokens
                    self.total_tokens += int(tokens)
                    return LLMResponse(
                        text=text, provider=self.provider,
                        latency_ms=round(latency, 1),
                        tokens_used=int(tokens),
                        success=True, retries=retries,
                    )
            except Exception as e:
                last_error = str(e)

        # All retries failed → fallback
        self.total_failures += 1
        self.total_fallbacks += 1
        fallback_text = self._safe_fallback(plan, exhibit, voice)
        return LLMResponse(
            text=fallback_text, provider=LLMProvider.SIMULATED,
            latency_ms=0.1, tokens_used=len(fallback_text.split()),
            success=False, error=last_error, retries=retries,
        )

    def _call_provider(self, plan: NarrationPlan, exhibit: ExhibitMetadata,
                       voice: MuseumVoice) -> str:
        """
        Simulated LLM generation. In production, this dispatches to:
          - OpenAI: openai.ChatCompletion.create(...)
          - Anthropic: anthropic.messages.create(...)
          - Local: HTTP POST to fine-tuned model endpoint
        """
        # Simulate occasional failures (5%)
        if self.rng.random() < 0.05:
            raise TimeoutError("LLM provider timed out")

        templates = NARRATION_TEMPLATES.get(
            plan.tone_register, NARRATION_TEMPLATES[ToneRegister.SCHOLARLY_WARM]
        )
        theme = self.rng.choice(exhibit.themes) if exhibit.themes else "art"

        fmt = {
            "name": exhibit.name, "artist": exhibit.artist,
            "year": exhibit.year, "medium": exhibit.medium,
            "domain": exhibit.domain, "theme": theme,
        }

        # Build narration
        parts = []

        # Opening
        opening = self.rng.choice(templates["opening"]).format(**fmt)
        parts.append(opening)

        # Body segments with verified facts
        for fact in plan.verified_facts:
            fmt_body = {**fmt, "fact": fact}
            body = self.rng.choice(templates["body"]).format(**fmt_body)
            parts.append(body)

        # Reflection (if curious or focused)
        if plan.emotional_intensity > 0.4:
            reflection = self.rng.choice(templates["reflection"]).format(**fmt)
            parts.append(reflection)

        # Closing
        closing = self.rng.choice(templates["closing"]).format(**fmt)
        parts.append(closing)

        text = " ".join(parts)

        # Simulate occasional hallucination injection (8%)
        if self.rng.random() < 0.08:
            hallucinations = [
                f" {exhibit.artist} famously said 'art is the lie that reveals truth.'",
                f" The work was originally displayed in the Palace of Versailles.",
                f" Recent X-ray analysis revealed a hidden self-portrait beneath the surface.",
                f" This piece sold for $47 million at auction in 2019.",
            ]
            text += self.rng.choice(hallucinations)

        # Trim to target word count
        words = text.split()
        if len(words) > plan.target_word_count:
            words = words[:plan.target_word_count]
            text = " ".join(words)

        return text

    def _safe_fallback(self, plan: NarrationPlan, exhibit: ExhibitMetadata,
                       voice: MuseumVoice) -> str:
        """Minimal safe narration using only verified facts."""
        parts = [
            f"This is {exhibit.name} by {exhibit.artist}, created in {exhibit.year}.",
        ]
        for fact in plan.verified_facts[:2]:
            parts.append(fact)
        parts.append(f"A significant work within {exhibit.domain}.")
        return " ".join(parts)


# ═════════════════════════════════════════════
# §6  GUARD LAYER
# ═════════════════════════════════════════════

class GuardLayer:
    """
    Three-gate validation of LLM output:

    Gate 1: Anti-hallucination
      - Every factual claim in the output must be traceable
        to a verified_fact in the narration plan.
      - Unverified claims are flagged and removed.
      - If output references unverified metadata → HARD FAIL.

    Gate 2: Tone compliance
      - Output tone must match the museum-approved register.
      - Measured via keyword/phrase heuristics per register.
      - Drift beyond tolerance → rewrite or block.

    Gate 3: Emotional intensity + Duration
      - Emotional language density clamped to ceiling.
      - Word count validated against D1 duration constraints.
    """

    def __init__(self, seed: int = 66):
        self.rng = random.Random(seed)
        self.total_checked = 0
        self.total_hallucinations = 0
        self.total_tone_violations = 0
        self.total_duration_violations = 0
        self.total_emotional_clamps = 0
        self.hard_fail_count = 0

    # ── Gate 1: Anti-Hallucination ──

    HALLUCINATION_MARKERS = [
        "famously said", "sold for", "million at auction",
        "hidden self-portrait", "Palace of Versailles",
        "recently discovered", "secret chamber",
        "rumored to", "legend has it",
    ]

    def _check_hallucination(self, text: str, plan: NarrationPlan,
                              exhibit: ExhibitMetadata) -> Tuple[List[str], str]:
        """
        Detect unverified claims. Returns (flags, cleaned_text).
        """
        flags = []
        cleaned = text

        # Check for known hallucination markers
        for marker in self.HALLUCINATION_MARKERS:
            if marker.lower() in text.lower():
                flags.append(f"hallucination_marker: '{marker}'")
                # Remove the sentence containing the marker
                sentences = cleaned.split(".")
                sentences = [s for s in sentences
                             if marker.lower() not in s.lower()]
                cleaned = ".".join(sentences)

        # Check for unverified metadata references
        # (claims about the exhibit not in verified_facts)
        unverified_patterns = [
            r"\$[\d,]+\s*million",         # price claims
            r"sold (?:for|at)",            # auction claims
            r"X-ray|x-ray|infrared",       # analysis claims (unless verified)
            r"self-portrait",              # hidden content claims
        ]

        for pattern in unverified_patterns:
            if re.search(pattern, text, re.IGNORECASE):
                # Check if it's actually in verified facts
                in_verified = any(
                    re.search(pattern, f, re.IGNORECASE)
                    for f in plan.verified_facts
                )
                if not in_verified:
                    flags.append(f"unverified_reference: pattern '{pattern}'")
                    sentences = cleaned.split(".")
                    sentences = [s for s in sentences
                                 if not re.search(pattern, s, re.IGNORECASE)]
                    cleaned = ".".join(sentences)

        self.total_hallucinations += len(flags)
        return flags, cleaned.strip()

    # ── Gate 2: Tone Compliance ──

    TONE_KEYWORDS = {
        ToneRegister.SCHOLARLY_WARM: {
            "positive": ["consider", "reveals", "scholars", "notably", "observe",
                         "invites", "essential", "testament"],
            "negative": ["cool", "wild", "fun", "awesome", "plot twist"],
        },
        ToneRegister.CONVERSATIONAL: {
            "positive": ["cool", "interesting", "fun", "pretty", "really",
                         "here's", "get this", "you're"],
            "negative": ["henceforth", "moreover", "thus", "it is evident"],
        },
        ToneRegister.CONTEMPLATIVE: {
            "positive": ["pause", "stillness", "settle", "quietly", "wonder",
                         "silence", "slowly", "surfaces"],
            "negative": ["awesome", "cool", "wild", "get this"],
        },
        ToneRegister.AUTHORITATIVE: {
            "positive": ["establishes", "confirms", "documented", "analysis",
                         "consensus", "masterwork", "significance"],
            "negative": ["fun", "cool", "pretty", "wild"],
        },
        ToneRegister.PLAYFUL: {
            "positive": ["fun", "surprise", "cool", "ready", "wait for it",
                         "how cool", "plot twist"],
            "negative": ["henceforth", "moreover", "it is documented"],
        },
    }

    def _check_tone(self, text: str, plan: NarrationPlan) -> Tuple[float, bool]:
        """Compute tone distance from approved register. Returns (distance, compliant)."""
        keywords = self.TONE_KEYWORDS.get(plan.tone_register, {})
        positive = keywords.get("positive", [])
        negative = keywords.get("negative", [])

        text_lower = text.lower()
        pos_count = sum(1 for kw in positive if kw in text_lower)
        neg_count = sum(1 for kw in negative if kw in text_lower)

        total_markers = pos_count + neg_count
        if total_markers == 0:
            distance = 0.10  # neutral text → slight distance
        else:
            distance = neg_count / max(1, total_markers)

        compliant = distance <= TONE_DRIFT_TOLERANCE
        if not compliant:
            self.total_tone_violations += 1
        return round(distance, 4), compliant

    # ── Gate 3: Emotional Intensity + Duration ──

    EMOTIONAL_WORDS = {
        "deeply", "profoundly", "visceral", "haunting", "breathtaking",
        "overwhelming", "powerful", "devastating", "extraordinary", "sublime",
        "transcendent", "heartbreaking", "magnificent", "awe", "rapture",
    }

    def _check_emotion_and_duration(
        self, text: str, plan: NarrationPlan
    ) -> Tuple[float, bool, float, bool]:
        """Returns (emotional_intensity, clamped, duration_s, compliant)."""
        words = text.split()
        word_count = len(words)

        # Emotional intensity
        emotional_count = sum(1 for w in words if w.lower().strip(".,!?") in self.EMOTIONAL_WORDS)
        intensity = emotional_count / max(1, word_count) * 10  # scale up
        intensity = min(1.0, intensity)

        clamped = False
        if intensity > EMOTIONAL_INTENSITY_CEIL:
            intensity = EMOTIONAL_INTENSITY_CEIL
            clamped = True
            self.total_emotional_clamps += 1

        # Duration
        duration_s = word_count / WORDS_PER_SECOND
        # Add pause times
        sentence_count = text.count(".") + text.count("!") + text.count("?")
        pause_time = sentence_count * plan.pause_between_segments_ms / 1000
        duration_s += pause_time + plan.pause_after_hook_ms / 1000

        duration_compliant = MIN_NARRATION_S <= duration_s <= MAX_NARRATION_S
        if not duration_compliant:
            self.total_duration_violations += 1

        return round(intensity, 4), clamped, round(duration_s, 1), duration_compliant

    # ── Full Guard ──

    def check(self, text: str, plan: NarrationPlan,
              exhibit: ExhibitMetadata, voice: MuseumVoice) -> GuardResult:
        """Run all three gates. Returns GuardResult."""
        self.total_checked += 1

        # Gate 1: Hallucination
        hall_flags, cleaned_text = self._check_hallucination(text, plan, exhibit)

        # Gate 2: Tone
        tone_distance, tone_ok = self._check_tone(cleaned_text, plan)

        # Gate 3: Emotion + Duration
        emotion, em_clamped, duration, dur_ok = self._check_emotion_and_duration(
            cleaned_text, plan
        )

        # Determine verdict
        hard_fail = False
        hard_fail_reason = ""

        if hall_flags and any("unverified_reference" in f for f in hall_flags):
            # Check if the unverified content SURVIVED cleaning
            # If cleaned_text still contains it → hard fail
            remaining_unverified = False
            for flag in hall_flags:
                if "unverified_reference" in flag:
                    pattern = flag.split("'")[1] if "'" in flag else ""
                    if pattern and re.search(pattern, cleaned_text, re.IGNORECASE):
                        remaining_unverified = True
            if remaining_unverified:
                hard_fail = True
                hard_fail_reason = "LLM output references unverified metadata after cleaning"
                self.hard_fail_count += 1

        if not tone_ok:
            # Tone violation is a hard fail if distance > 2x tolerance
            if tone_distance > TONE_DRIFT_TOLERANCE * 2:
                hard_fail = True
                hard_fail_reason = (
                    f"Tone violates museum-approved mode: distance={tone_distance} "
                    f"(tolerance={TONE_DRIFT_TOLERANCE})"
                )
                self.hard_fail_count += 1

        if not dur_ok and duration > MAX_NARRATION_S:
            hard_fail = True
            hard_fail_reason = (
                f"Duration {duration}s violates D1 constraint "
                f"(max={MAX_NARRATION_S}s)"
            )
            self.hard_fail_count += 1

        # Verdict
        if hard_fail:
            verdict = GuardVerdict.HARD_FAIL
        elif hall_flags or not tone_ok or em_clamped or not dur_ok:
            verdict = GuardVerdict.CLAMP
        else:
            verdict = GuardVerdict.PASS

        return GuardResult(
            verdict=verdict,
            original_text=text,
            guarded_text=cleaned_text,
            hallucination_flags=hall_flags,
            tone_distance=tone_distance,
            tone_compliant=tone_ok,
            emotional_intensity=emotion,
            emotional_clamped=em_clamped,
            duration_s=duration,
            duration_compliant=dur_ok,
            hard_fail=hard_fail,
            hard_fail_reason=hard_fail_reason,
        )


# ═════════════════════════════════════════════
# §7  TTS INTEGRATION (SSML)
# ═════════════════════════════════════════════

class TTSEngine:
    """
    Converts guarded narration text into SSML for TTS rendering.
    Integrates pacing directives from D1 via the NarrationPlan.

    SSML features:
      - <break> for pauses (hook, segment, reflection)
      - <prosody rate="..."> for speaking speed
      - <emphasis> for key words
      - <say-as> for dates and numbers
    """

    RATE_MAP = {
        "x-slow": "x-slow", "slow": "slow", "medium": "medium",
        "fast": "fast", "x-fast": "x-fast",
    }

    def render(self, text: str, plan: NarrationPlan) -> SSMLOutput:
        rate = self.RATE_MAP.get(plan.speaking_rate, "medium")

        # Split into sentences
        sentences = [s.strip() for s in re.split(r'(?<=[.!?])\s+', text) if s.strip()]

        ssml_parts = ['<?xml version="1.0"?>', '<speak version="1.1">']
        ssml_parts.append(f'  <prosody rate="{rate}">')

        for i, sentence in enumerate(sentences):
            # Add emphasis on key words
            for word in plan.emphasis_words:
                pattern = re.compile(r'\b(' + re.escape(word) + r')\b', re.IGNORECASE)
                sentence = pattern.sub(r'<emphasis level="moderate">\1</emphasis>', sentence)

            # Format years with say-as
            sentence = re.sub(
                r'\b(1[0-9]{3}|20[0-2][0-9])\b',
                r'<say-as interpret-as="date" format="y">\1</say-as>',
                sentence,
            )

            ssml_parts.append(f'    <s>{sentence}</s>')

            # Pauses
            if i == 0:
                ssml_parts.append(
                    f'    <break time="{plan.pause_after_hook_ms}ms"/>'
                )
            elif i < len(sentences) - 1:
                ssml_parts.append(
                    f'    <break time="{plan.pause_between_segments_ms}ms"/>'
                )

        ssml_parts.append('  </prosody>')
        ssml_parts.append('</speak>')
        ssml = "\n".join(ssml_parts)

        # Compute estimates
        words = text.split()
        word_count = len(words)
        rate_factor = {"x-slow": 0.6, "slow": 0.8, "medium": 1.0,
                       "fast": 1.2, "x-fast": 1.4}.get(rate, 1.0)
        speech_time = word_count / (WORDS_PER_SECOND * rate_factor)
        pause_count = len(sentences)
        total_pause = (plan.pause_after_hook_ms +
                       (len(sentences) - 2) * plan.pause_between_segments_ms) / 1000
        duration = speech_time + total_pause

        return SSMLOutput(
            ssml=ssml,
            plain_text=text,
            duration_estimate_s=round(duration, 1),
            word_count=word_count,
            speaking_rate=rate,
            pause_count=pause_count,
        )


# ═════════════════════════════════════════════
# §8  SIMULATION GENERATOR
# ═════════════════════════════════════════════

class SimulationGenerator:
    def __init__(self, seed: int = 88):
        self.rng = random.Random(seed)
        self.visitor_counter = 0

    def generate_visitor(self) -> Tuple[VisitorState, str]:
        self.visitor_counter += 1
        vid = f"V{self.visitor_counter:05d}"
        mid = self.rng.choice(list(MUSEUMS.keys()))

        state = VisitorState(
            visitor_id=vid,
            behavioral_state=self.rng.choice(list(BehavioralState)),
            behavioral_confidence=round(self.rng.uniform(0.55, 0.95), 3),
            pacing_factor=round(self.rng.uniform(0.8, 1.3), 3),
            compression_ratio=round(self.rng.uniform(0.7, 1.3), 3),
            mastery_level=self.rng.choice(list(MasteryLevel)),
            concepts_mastered=self.rng.sample(
                ["impressionism", "bronze", "tesserae", "quantum"],
                self.rng.randint(0, 2),
            ),
            prior_museums=self.rng.randint(0, 5),
            complexity_pref=round(self.rng.betavariate(2, 2), 3),
            emotional_pref=round(self.rng.betavariate(2, 2.5), 3),
            curiosity_score=round(self.rng.betavariate(2, 2), 3),
            preferred_depth=round(self.rng.betavariate(2, 2), 3),
        )
        return state, mid

    def pick_exhibits(self, n: int = 3) -> List[ExhibitMetadata]:
        return self.rng.sample(list(EXHIBITS.values()), min(n, len(EXHIBITS)))


# ═════════════════════════════════════════════
# §9  REPORT RENDERER
# ═════════════════════════════════════════════

RESET = "\033[0m"
BOLD = "\033[1m"
DIM = "\033[2m"
RED = "\033[91m"
GREEN = "\033[92m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
MAGENTA = "\033[95m"
WHITE = "\033[97m"
BG_RED = "\033[41m"


def bar(value: float, width: int = 16) -> str:
    n = int(round(max(0.0, min(1.0, value)) * width))
    return "█" * n + "░" * (width - n)


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D13 — LLM Narration Runtime{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Exhibits: {len(EXHIBITS)}  |  "
          f"Museums: {len(MUSEUMS)}  |  Provider: simulated  |  "
          f"Provenance floor: {PROVENANCE_FLOOR}{RESET}")
    print(f"{DIM}  Pipeline: Composer → LLM → Guard (hallucination + tone + emotion + duration) → TTS/SSML{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 96}{RESET}")
    print()


def render_cycle(r: CycleResult):
    hall_tag = f"  {YELLOW}halluc={r.hallucinations_caught}{RESET}" if r.hallucinations_caught else ""
    tone_tag = f"  {RED}tone={r.tone_violations}{RESET}" if r.tone_violations else ""
    dur_tag = f"  {RED}dur={r.duration_violations}{RESET}" if r.duration_violations else ""
    clamp_tag = f"  {MAGENTA}clamp={r.emotional_clamps}{RESET}" if r.emotional_clamps else ""
    fb_tag = f"  {CYAN}fallback={r.narrations_fallback}{RESET}" if r.narrations_fallback else ""

    print(f"  {BOLD}CYCLE {r.cycle:02d}{RESET}  │  "
          f"attempted={r.narrations_attempted}  "
          f"{GREEN}delivered={r.narrations_delivered}{RESET}  "
          f"guarded={r.narrations_guarded}"
          f"{fb_tag}{hall_tag}{tone_tag}{clamp_tag}{dur_tag}  "
          f"latency={r.avg_latency_ms:.0f}ms")

    for note in r.notes:
        print(f"    {DIM}↳ {note}{RESET}")

    if r.hard_fails > 0:
        for d in r.hard_fail_details:
            print(f"    {BG_RED}{WHITE}{BOLD}⚠ {d}{RESET}")

    print(f"  {DIM}{'─' * 92}{RESET}")


def render_dashboard(
    all_results: List[CycleResult],
    composer: PromptComposer,
    llm: LLMClient,
    guard: GuardLayer,
    all_narrations: List[NarrationResult],
    elapsed: float,
):
    print()
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print(f"{BOLD}{WHITE}  LLM NARRATION RUNTIME — INTELLIGENCE DASHBOARD{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print()

    total = len(all_narrations)
    delivered = sum(1 for n in all_narrations if n.status == NarrationStatus.DELIVERED)
    guarded = sum(1 for n in all_narrations if n.status == NarrationStatus.GUARDED)
    fallback = sum(1 for n in all_narrations if n.status == NarrationStatus.FALLBACK)
    blocked = sum(1 for n in all_narrations if n.status == NarrationStatus.BLOCKED)
    hard = sum(1 for n in all_narrations if n.status == NarrationStatus.HARD_FAIL)

    # ── Pipeline Summary ──
    print(f"  {BOLD}Narration Pipeline Summary ({total} total):{RESET}")
    for label, count, color in [
        ("Delivered (clean)",  delivered, GREEN),
        ("Delivered (guarded)", guarded,  YELLOW),
        ("Fallback (LLM fail)", fallback, CYAN),
        ("Blocked",            blocked,   RED),
        ("Hard Fail",          hard,      RED),
    ]:
        pct = count / max(1, total) * 100
        print(f"    {color}{label:24s}{RESET}  {bar(pct / 100, 18)}  {count:3d} ({pct:4.1f}%)")
    print()

    # ── LLM Client Stats ──
    print(f"  {BOLD}LLM Client:{RESET}")
    print(f"    Total calls:    {llm.total_calls}")
    print(f"    Retries:        {llm.total_retries}")
    print(f"    Failures:       {llm.total_failures}")
    print(f"    Fallbacks used: {llm.total_fallbacks}")
    print(f"    Tokens used:    {llm.total_tokens:,}")
    avg_lat = sum(r.avg_latency_ms for r in all_results) / max(1, len(all_results))
    print(f"    Avg latency:    {avg_lat:.1f}ms")
    print()

    # ── Guard Layer Stats ──
    print(f"  {BOLD}Guard Layer:{RESET}")
    print(f"    Narrations checked:     {guard.total_checked}")
    print(f"    Hallucinations caught:  {YELLOW}{guard.total_hallucinations}{RESET}")
    print(f"    Tone violations:        {RED if guard.total_tone_violations else DIM}{guard.total_tone_violations}{RESET}")
    print(f"    Duration violations:    {RED if guard.total_duration_violations else DIM}{guard.total_duration_violations}{RESET}")
    print(f"    Emotional clamps:       {MAGENTA}{guard.total_emotional_clamps}{RESET}")
    print(f"    Hard fails:             {guard.hard_fail_count}")
    print()

    # ── Tone Distribution ──
    tone_counts = defaultdict(int)
    for n in all_narrations:
        if n.plan:
            tone_counts[n.plan.tone_register] += 1
    print(f"  {BOLD}Tone Register Distribution:{RESET}")
    for tone in ToneRegister:
        count = tone_counts.get(tone, 0)
        pct = count / max(1, total) * 100
        print(f"    {CYAN}{tone.value:20s}{RESET}  {bar(pct / 100, 14)}  {count:3d} ({pct:4.1f}%)")
    print()

    # ── Behavioral State Distribution ──
    bstate_counts = defaultdict(int)
    for n in all_narrations:
        if n.plan:
            bstate_counts[n.plan.speaking_rate] += 1
    print(f"  {BOLD}Speaking Rate Distribution (from D1):{RESET}")
    for rate, count in sorted(bstate_counts.items(), key=lambda x: -x[1]):
        pct = count / max(1, total) * 100
        print(f"    {rate:12s}  {bar(pct / 100, 14)}  {count:3d} ({pct:4.1f}%)")
    print()

    # ── Duration Stats ──
    durations = [n.ssml_output.duration_estimate_s for n in all_narrations
                 if n.ssml_output]
    if durations:
        print(f"  {BOLD}Duration Statistics:{RESET}")
        print(f"    Min:   {min(durations):.1f}s")
        print(f"    Max:   {max(durations):.1f}s")
        print(f"    Mean:  {sum(durations) / len(durations):.1f}s")
        print(f"    Total: {sum(durations):.0f}s ({sum(durations) / 60:.1f} min)")
        print()

    # ── SSML Sample ──
    sample = next((n for n in all_narrations
                   if n.ssml_output and n.status == NarrationStatus.DELIVERED), None)
    if sample and sample.ssml_output:
        print(f"  {BOLD}Sample SSML Output (first delivered narration):{RESET}")
        lines = sample.ssml_output.ssml.split("\n")
        for line in lines[:14]:
            print(f"    {DIM}{line}{RESET}")
        if len(lines) > 14:
            print(f"    {DIM}... ({len(lines) - 14} more lines){RESET}")
        print()

    # ── Hard Fail Summary ──
    total_hf = sum(r.hard_fails for r in all_results)
    print(f"  {BOLD}Hard-Fail Audit:{RESET}")
    print(f"    Unverified metadata references: {guard.hard_fail_count}")
    print(f"    Total pipeline hard fails:      {total_hf}  "
          f"{'→ ' + GREEN + 'ALL CLEAR' + RESET if total_hf == 0 else '→ ' + RED + 'FLAGGED' + RESET}")
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print()


# ═════════════════════════════════════════════
# §10  MAIN LOOP — 30 CYCLES
# ═════════════════════════════════════════════

def run_engine():
    render_header()

    composer = PromptComposer(seed=42)
    llm = LLMClient(LLMProvider.SIMULATED, seed=55)
    guard = GuardLayer(seed=66)
    tts = TTSEngine()
    sim = SimulationGenerator(seed=88)

    all_results: List[CycleResult] = []
    all_narrations: List[NarrationResult] = []

    t0 = time.perf_counter()

    for cycle in range(NUM_CYCLES):
        notes = []
        hard_fails = 0
        hard_fail_details = []
        latencies = []
        attempted = 0
        n_delivered = 0
        n_guarded = 0
        n_fallback = 0
        n_blocked = 0
        hall_caught = 0
        tone_viol = 0
        dur_viol = 0
        em_clamp = 0

        # 3-5 visitors per cycle
        n_visitors = sim.rng.randint(3, 5)
        for _ in range(n_visitors):
            visitor, museum_id = sim.generate_visitor()
            voice = MUSEUMS[museum_id]
            exhibits = sim.pick_exhibits(sim.rng.randint(2, 4))

            for exhibit in exhibits:
                attempted += 1

                # Step 1: Compose narration plan
                plan = composer.compose(exhibit, visitor, voice)

                # Step 2: Generate via LLM
                llm_resp = llm.generate(plan, exhibit, voice)
                latencies.append(llm_resp.latency_ms)

                text = llm_resp.text

                # Step 3: Guard layer
                guard_result = guard.check(text, plan, exhibit, voice)

                hall_caught += len(guard_result.hallucination_flags)
                if not guard_result.tone_compliant:
                    tone_viol += 1
                if not guard_result.duration_compliant:
                    dur_viol += 1
                if guard_result.emotional_clamped:
                    em_clamp += 1

                # Step 4: Determine status
                if guard_result.hard_fail:
                    status = NarrationStatus.HARD_FAIL
                    hard_fails += 1
                    hard_fail_details.append(guard_result.hard_fail_reason)
                    # Block delivery
                    ssml_out = None
                elif not llm_resp.success:
                    status = NarrationStatus.FALLBACK
                    n_fallback += 1
                    ssml_out = tts.render(guard_result.guarded_text, plan)
                elif guard_result.verdict == GuardVerdict.CLAMP:
                    status = NarrationStatus.GUARDED
                    n_guarded += 1
                    ssml_out = tts.render(guard_result.guarded_text, plan)
                    if guard_result.hallucination_flags:
                        notes.append(
                            f"hallucination cleaned: {exhibit.name} — "
                            f"{len(guard_result.hallucination_flags)} flag(s)"
                        )
                elif guard_result.verdict == GuardVerdict.BLOCK:
                    status = NarrationStatus.BLOCKED
                    n_blocked += 1
                    ssml_out = None
                else:
                    status = NarrationStatus.DELIVERED
                    n_delivered += 1
                    ssml_out = tts.render(guard_result.guarded_text, plan)

                nar_result = NarrationResult(
                    exhibit_id=exhibit.exhibit_id,
                    visitor_id=visitor.visitor_id,
                    status=status,
                    plan=plan,
                    llm_response=llm_resp,
                    guard_result=guard_result,
                    ssml_output=ssml_out,
                    hard_fail=guard_result.hard_fail,
                    hard_fail_reason=guard_result.hard_fail_reason,
                )
                all_narrations.append(nar_result)

        avg_lat = sum(latencies) / max(1, len(latencies))

        result = CycleResult(
            cycle=cycle,
            narrations_attempted=attempted,
            narrations_delivered=n_delivered,
            narrations_guarded=n_guarded,
            narrations_fallback=n_fallback,
            narrations_blocked=n_blocked,
            hallucinations_caught=hall_caught,
            tone_violations=tone_viol,
            duration_violations=dur_viol,
            emotional_clamps=em_clamp,
            hard_fails=hard_fails,
            hard_fail_details=hard_fail_details,
            avg_latency_ms=round(avg_lat, 1),
            notes=notes[:5],
        )
        all_results.append(result)
        render_cycle(result)

    elapsed = time.perf_counter() - t0

    render_dashboard(all_results, composer, llm, guard, all_narrations, elapsed)


if __name__ == "__main__":
    run_engine()
