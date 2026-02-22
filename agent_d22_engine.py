"""
=============================================================================
Agent D22: AI Explainability Engine
=============================================================================

Exposes how narration decisions were made — without overwhelming users or
leaking system internals.

Subsystems:
  1. Narration Decision Trace (why exhibit selected, complexity scaled, emotional density)
  2. Confidence Display Layer (visual meter, source attribution)
  3. Personalization Transparency (human-readable reasons for tailoring)
  4. Curator Mode Trace (institution-approved vs AI-generated content)

Hard Fail:
  - Revealing raw model internals or system vulnerabilities.

Every explanation output passes through a Redaction Gate that scrubs
internal system details, model weights, prompt templates, API keys,
confidence thresholds, agent names, and architecture information.
=============================================================================
"""

import os
import sys
import time
import math
import random
import hashlib
import uuid
import re
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional, Set, Tuple
from copy import deepcopy


# =============================================================================
# Enums
# =============================================================================

class ExplanationAudience(Enum):
    VISITOR = "visitor"           # end-user: simple, friendly
    CURATOR = "curator"           # museum staff: detailed, technical
    INTERNAL = "internal"         # system-only: never exposed


class DecisionType(Enum):
    EXHIBIT_SELECTION = "exhibit_selection"
    COMPLEXITY_SCALING = "complexity_scaling"
    EMOTIONAL_DENSITY = "emotional_density"
    PACING_ADJUSTMENT = "pacing_adjustment"
    THEME_ROUTING = "theme_routing"
    NARRATION_STYLE = "narration_style"
    REFLECTION_PROMPT = "reflection_prompt"


class ContentOrigin(Enum):
    INSTITUTION_APPROVED = "institution_approved"
    AI_GENERATED_GROUNDED = "ai_generated_grounded"
    AI_GENERATED_TEMPLATE = "ai_generated_template"
    CURATOR_AUTHORED = "curator_authored"
    HYBRID = "hybrid"


class ConfidenceLevel(Enum):
    VERY_HIGH = "very_high"     # 0.90+
    HIGH = "high"               # 0.75-0.89
    MODERATE = "moderate"       # 0.60-0.74
    LOW = "low"                 # 0.40-0.59
    VERY_LOW = "very_low"       # < 0.40


class RedactionCategory(Enum):
    MODEL_WEIGHTS = "model_weights"
    PROMPT_TEMPLATES = "prompt_templates"
    API_KEYS = "api_keys"
    SYSTEM_ARCHITECTURE = "system_architecture"
    CONFIDENCE_THRESHOLDS = "confidence_thresholds"
    AGENT_INTERNALS = "agent_internals"
    VULNERABILITY_INFO = "vulnerability_info"
    RAW_SCORES = "raw_scores"
    TRAINING_DATA = "training_data"
    INFRASTRUCTURE = "infrastructure"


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
# Redaction Gate — the Hard Fail enforcement layer
# =============================================================================

# Patterns that indicate raw model internals / system vulnerabilities
FORBIDDEN_PATTERNS: List[Tuple[str, RedactionCategory]] = [
    # Model weights & architecture
    (r"weight[s]?\s*[:=]\s*[\d.]+", RedactionCategory.MODEL_WEIGHTS),
    (r"bias\s*[:=]\s*[-\d.]+", RedactionCategory.MODEL_WEIGHTS),
    (r"embedding\s*[:=]", RedactionCategory.MODEL_WEIGHTS),
    (r"softmax|sigmoid|relu|tanh|gelu", RedactionCategory.MODEL_WEIGHTS),
    (r"gradient|backprop|loss\s*function", RedactionCategory.MODEL_WEIGHTS),
    (r"epoch\s*\d+|batch_size|learning_rate", RedactionCategory.TRAINING_DATA),
    (r"fine.?tun(e|ing)", RedactionCategory.TRAINING_DATA),
    (r"training\s*(data|set|corpus|loss)", RedactionCategory.TRAINING_DATA),

    # Prompt templates
    (r"system\s*prompt", RedactionCategory.PROMPT_TEMPLATES),
    (r"<\|.*?\|>", RedactionCategory.PROMPT_TEMPLATES),
    (r"INST\]|<<SYS>>", RedactionCategory.PROMPT_TEMPLATES),
    (r"prompt_template|few.?shot", RedactionCategory.PROMPT_TEMPLATES),
    (r"chain.?of.?thought|CoT", RedactionCategory.PROMPT_TEMPLATES),

    # API keys & secrets
    (r"sk-[a-zA-Z0-9]{20,}", RedactionCategory.API_KEYS),
    (r"api[_-]?key\s*[:=]", RedactionCategory.API_KEYS),
    (r"bearer\s+[a-zA-Z0-9]{20,}", RedactionCategory.API_KEYS),
    (r"secret\s*[:=]", RedactionCategory.API_KEYS),
    (r"password\s*[:=]", RedactionCategory.API_KEYS),
    (r"token\s*[:=]\s*['\"][a-zA-Z0-9]", RedactionCategory.API_KEYS),

    # System architecture
    (r"kubernetes|k8s|docker|container", RedactionCategory.INFRASTRUCTURE),
    (r"pod\s*(name|id)|replica\s*set", RedactionCategory.INFRASTRUCTURE),
    (r"endpoint\s*[:=]\s*https?://", RedactionCategory.INFRASTRUCTURE),
    (r"localhost:\d+|0\.0\.0\.0:\d+", RedactionCategory.INFRASTRUCTURE),
    (r"postgresql|redis|mongodb", RedactionCategory.INFRASTRUCTURE),
    (r"aws|gcp|azure|s3\s*bucket", RedactionCategory.INFRASTRUCTURE),

    # Agent internals
    (r"agent[_\s]?d\d{1,2}", RedactionCategory.AGENT_INTERNALS),
    (r"circuit[_\s]?breaker", RedactionCategory.AGENT_INTERNALS),
    (r"event[_\s]?bus", RedactionCategory.AGENT_INTERNALS),
    (r"state[_\s]?manager", RedactionCategory.AGENT_INTERNALS),
    (r"orchestrat(or|ion)\s*(engine|layer)", RedactionCategory.AGENT_INTERNALS),
    (r"hard[_\s]?fail\s*(tracker|condition)", RedactionCategory.AGENT_INTERNALS),

    # Vulnerability information
    (r"CVE-\d{4}-\d+", RedactionCategory.VULNERABILITY_INFO),
    (r"exploit|injection\s*attack|XSS|CSRF", RedactionCategory.VULNERABILITY_INFO),
    (r"buffer\s*overflow|race\s*condition", RedactionCategory.VULNERABILITY_INFO),
    (r"privilege\s*escalat", RedactionCategory.VULNERABILITY_INFO),
    (r"bypass\s*(auth|security)", RedactionCategory.VULNERABILITY_INFO),

    # Raw numerical scores (internal)
    (r"raw_score\s*[:=]\s*[\d.]+", RedactionCategory.RAW_SCORES),
    (r"internal_confidence\s*[:=]", RedactionCategory.RAW_SCORES),
    (r"threshold\s*[:=]\s*0\.\d+", RedactionCategory.CONFIDENCE_THRESHOLDS),
    (r"min_confidence|max_retries|timeout_ms", RedactionCategory.CONFIDENCE_THRESHOLDS),
]


@dataclass
class RedactionResult:
    """Result of running text through the redaction gate."""
    original_text: str
    redacted_text: str
    violations_found: int
    violation_categories: List[RedactionCategory]
    is_safe: bool


class RedactionGate:
    """
    Scrubs all explanation outputs to prevent leaking model internals
    or system vulnerabilities. This is the HARD FAIL enforcement layer.
    """

    def __init__(self):
        self._compiled_patterns = [
            (re.compile(pattern, re.IGNORECASE), category)
            for pattern, category in FORBIDDEN_PATTERNS
        ]
        self._total_scanned = 0
        self._total_violations = 0
        self._total_redacted = 0
        self._violation_log: List[Dict[str, Any]] = []

    def scan_and_redact(self, text: str, context: str = "") -> RedactionResult:
        """Scan text for forbidden patterns. Redact violations."""
        self._total_scanned += 1
        violations: List[RedactionCategory] = []
        redacted = text

        for pattern, category in self._compiled_patterns:
            matches = pattern.findall(redacted)
            if matches:
                for match in matches:
                    violations.append(category)
                    self._violation_log.append({
                        "pattern": pattern.pattern,
                        "category": category.value,
                        "match": match if isinstance(match, str) else str(match),
                        "context": context,
                        "timestamp": time.time(),
                    })
                # Redact the matches
                redacted = pattern.sub("[REDACTED]", redacted)

        self._total_violations += len(violations)
        if violations:
            self._total_redacted += 1

        return RedactionResult(
            original_text=text,
            redacted_text=redacted,
            violations_found=len(violations),
            violation_categories=violations,
            is_safe=len(violations) == 0,
        )

    def is_safe(self, text: str) -> bool:
        """Quick check — does the text contain forbidden patterns?"""
        for pattern, _ in self._compiled_patterns:
            if pattern.search(text):
                return False
        return True

    def stats(self) -> Dict[str, int]:
        return {
            "total_scanned": self._total_scanned,
            "total_violations": self._total_violations,
            "total_redacted": self._total_redacted,
        }

    def get_violation_log(self) -> List[Dict[str, Any]]:
        return list(self._violation_log)


# =============================================================================
# 1. Narration Decision Trace
# =============================================================================

@dataclass
class DecisionFactor:
    """A single factor that contributed to a narration decision."""
    factor_name: str
    human_description: str        # visitor-safe description
    internal_detail: str          # system-only detail (never exposed)
    weight: float                 # 0-1 contribution weight
    direction: str                # "positive", "negative", "neutral"


@dataclass
class NarrationDecisionTrace:
    """Complete trace of why a narration decision was made."""
    trace_id: str
    decision_type: DecisionType
    exhibit_id: str
    visitor_hash: str
    timestamp: float
    factors: List[DecisionFactor]
    final_outcome: str
    visitor_explanation: str      # safe for end-user
    curator_explanation: str      # detailed for curator
    internal_log: str             # system-only (never exposed)
    confidence: float


class DecisionTracer:
    """Generates and manages narration decision traces."""

    def __init__(self, redaction_gate: RedactionGate):
        self._gate = redaction_gate
        self._traces: List[NarrationDecisionTrace] = []

    def trace_exhibit_selection(self, exhibit_id: str, visitor_hash: str,
                                 visitor_prefs: Dict[str, float],
                                 exhibit_score: float) -> NarrationDecisionTrace:
        """Trace why a particular exhibit was selected for the tour."""
        factors = []

        # Preference match factor
        pref_match = random.uniform(0.5, 0.95)
        factors.append(DecisionFactor(
            factor_name="Preference Match",
            human_description="This exhibit aligns with art styles you've enjoyed before.",
            internal_detail=f"preference_cosine_similarity={pref_match:.4f}, vector={visitor_prefs}",
            weight=0.40, direction="positive",
        ))

        # Variety factor
        variety = random.uniform(0.3, 0.8)
        factors.append(DecisionFactor(
            factor_name="Experience Variety",
            human_description="We included this to broaden your cultural perspective.",
            internal_detail=f"diversity_score={variety:.4f}, agent_d3_weight=0.25",
            weight=0.25, direction="positive",
        ))

        # Spatial factor
        spatial = random.uniform(0.5, 0.9)
        factors.append(DecisionFactor(
            factor_name="Proximity",
            human_description="This exhibit is conveniently located on your route.",
            internal_detail=f"spatial_distance=12.4m, flow_optimizer_score={spatial:.4f}",
            weight=0.20, direction="positive",
        ))

        # Engagement prediction
        engage = random.uniform(0.4, 0.9)
        factors.append(DecisionFactor(
            factor_name="Engagement Prediction",
            human_description="Visitors with similar interests typically enjoy this piece.",
            internal_detail=f"engagement_model_v3.predict(visitor={visitor_hash})={engage:.4f}, threshold=0.35",
            weight=0.15, direction="positive",
        ))

        # Build visitor explanation (SAFE)
        top_factors = sorted(factors, key=lambda f: f.weight, reverse=True)[:2]
        visitor_exp = " Also, ".join(f.human_description for f in top_factors)

        # Build curator explanation (detailed but safe)
        curator_exp = (f"Exhibit {exhibit_id} selected based on: "
                       + ", ".join(f"{f.factor_name} ({f.weight:.0%})" for f in factors)
                       + f". Overall match score: {exhibit_score:.2f}.")

        # Internal log (NEVER exposed)
        internal = (f"agent_d1_state=focused, agent_d3_divergence=0.42, "
                    f"raw_score={exhibit_score:.6f}, model_version=v3.2.1, "
                    f"threshold=0.35, circuit_breaker=closed")

        trace = NarrationDecisionTrace(
            trace_id=f"trace-sel-{uuid.uuid4().hex[:8]}",
            decision_type=DecisionType.EXHIBIT_SELECTION,
            exhibit_id=exhibit_id, visitor_hash=visitor_hash,
            timestamp=time.time(), factors=factors,
            final_outcome=f"Selected exhibit {exhibit_id}",
            visitor_explanation=visitor_exp,
            curator_explanation=curator_exp,
            internal_log=internal,
            confidence=exhibit_score,
        )
        self._traces.append(trace)
        return trace

    def trace_complexity_scaling(self, exhibit_id: str, visitor_hash: str,
                                  mastery_level: float,
                                  target_complexity: float) -> NarrationDecisionTrace:
        """Trace why complexity was adjusted."""
        factors = [
            DecisionFactor(
                factor_name="Your Experience Level",
                human_description="We adjusted the depth based on your growing familiarity with art.",
                internal_detail=f"mastery={mastery_level:.4f}, d2_decay_rate=0.015",
                weight=0.50, direction="positive",
            ),
            DecisionFactor(
                factor_name="Exhibit Complexity",
                human_description="This piece has layers of meaning we're gradually revealing to you.",
                internal_detail=f"exhibit_complexity=0.78, target_scaled={target_complexity:.4f}",
                weight=0.30, direction="positive",
            ),
            DecisionFactor(
                factor_name="Session Pacing",
                human_description="We're keeping a comfortable pace through your tour.",
                internal_detail=f"d1_behavioral_state=curious, cognitive_load=0.62",
                weight=0.20, direction="neutral",
            ),
        ]

        visitor_exp = ("The narration depth was adjusted to match your experience level. "
                       "As you explore more, the stories become richer.")
        curator_exp = (f"Complexity scaled from {mastery_level:.2f} to {target_complexity:.2f} "
                       f"based on visitor mastery profile and exhibit complexity rating.")
        internal = (f"agent_d2_mastery={mastery_level:.6f}, agent_d1_state=curious, "
                    f"learning_rate=0.015, model_checkpoint=cp-2024-q3")

        trace = NarrationDecisionTrace(
            trace_id=f"trace-cplx-{uuid.uuid4().hex[:8]}",
            decision_type=DecisionType.COMPLEXITY_SCALING,
            exhibit_id=exhibit_id, visitor_hash=visitor_hash,
            timestamp=time.time(), factors=factors,
            final_outcome=f"Complexity set to {target_complexity:.2f}",
            visitor_explanation=visitor_exp,
            curator_explanation=curator_exp,
            internal_log=internal,
            confidence=random.uniform(0.7, 0.95),
        )
        self._traces.append(trace)
        return trace

    def trace_emotional_density(self, exhibit_id: str, visitor_hash: str,
                                 emotional_state: str,
                                 density: float) -> NarrationDecisionTrace:
        """Trace why emotional density was adjusted."""
        factors = [
            DecisionFactor(
                factor_name="Your Emotional Response",
                human_description="We sensed you were deeply engaged and matched that energy.",
                internal_detail=f"emotional_profile={emotional_state}, baseline_awe=0.65",
                weight=0.45, direction="positive",
            ),
            DecisionFactor(
                factor_name="Exhibit Emotional Weight",
                human_description="This artwork naturally evokes strong emotions.",
                internal_detail=f"exhibit_emotion_vector=[0.8, 0.3, 0.6], d8_approved_intensity=0.7",
                weight=0.35, direction="positive",
            ),
            DecisionFactor(
                factor_name="Emotional Balance",
                human_description="We're balancing moments of intensity with reflection.",
                internal_detail=f"session_emotion_variance=0.12, s23_clamp=0.25",
                weight=0.20, direction="neutral",
            ),
        ]

        visitor_exp = (f"The narration's emotional tone was shaped by the artwork's power "
                       f"and your engagement pattern.")
        curator_exp = (f"Emotional density set to {density:.2f} based on visitor "
                       f"state '{emotional_state}' and exhibit emotional weight.")
        internal = (f"d1_register=contemplative, s23_max_shift=0.25, "
                    f"raw_score={density:.6f}, softmax_output=[0.3, 0.5, 0.2]")

        trace = NarrationDecisionTrace(
            trace_id=f"trace-emo-{uuid.uuid4().hex[:8]}",
            decision_type=DecisionType.EMOTIONAL_DENSITY,
            exhibit_id=exhibit_id, visitor_hash=visitor_hash,
            timestamp=time.time(), factors=factors,
            final_outcome=f"Emotional density set to {density:.2f}",
            visitor_explanation=visitor_exp,
            curator_explanation=curator_exp,
            internal_log=internal,
            confidence=random.uniform(0.65, 0.90),
        )
        self._traces.append(trace)
        return trace

    def get_traces(self) -> List[NarrationDecisionTrace]:
        return list(self._traces)


# =============================================================================
# 2. Confidence Display Layer
# =============================================================================

@dataclass
class ConfidenceDisplay:
    """Visitor-facing confidence meter for a narration segment."""
    display_id: str
    exhibit_id: str
    narrative_segment: str
    confidence_level: ConfidenceLevel
    confidence_label: str           # e.g. "Well-supported", "Emerging research"
    source_attributions: List[Dict[str, str]]
    visual_meter_value: int         # 1-5 bars
    visitor_note: str               # short explanation


class ConfidenceDisplayBuilder:
    """Builds confidence displays with source attribution."""

    LEVEL_LABELS = {
        ConfidenceLevel.VERY_HIGH: ("Well-established fact", 5),
        ConfidenceLevel.HIGH: ("Supported by multiple sources", 4),
        ConfidenceLevel.MODERATE: ("Based on scholarly research", 3),
        ConfidenceLevel.LOW: ("Emerging interpretation", 2),
        ConfidenceLevel.VERY_LOW: ("Speculative connection", 1),
    }

    SOURCE_POOL = [
        {"name": "Museum Official Catalog", "type": "institutional"},
        {"name": "Art Historical Consensus", "type": "academic"},
        {"name": "Curator Annotation", "type": "expert"},
        {"name": "Academic Journal", "type": "academic"},
        {"name": "Primary Source (letters)", "type": "primary"},
        {"name": "Archaeological Record", "type": "evidence"},
        {"name": "Cross-Reference Analysis", "type": "computational"},
    ]

    def __init__(self, redaction_gate: RedactionGate):
        self._gate = redaction_gate
        self._displays: List[ConfidenceDisplay] = []

    def build_display(self, exhibit_id: str, narrative: str,
                      confidence: float) -> ConfidenceDisplay:
        """Build a confidence display for a narration segment."""
        if confidence >= 0.90:
            level = ConfidenceLevel.VERY_HIGH
        elif confidence >= 0.75:
            level = ConfidenceLevel.HIGH
        elif confidence >= 0.60:
            level = ConfidenceLevel.MODERATE
        elif confidence >= 0.40:
            level = ConfidenceLevel.LOW
        else:
            level = ConfidenceLevel.VERY_LOW

        label, meter = self.LEVEL_LABELS[level]

        # Select sources based on confidence
        num_sources = min(max(1, int(confidence * 5)), 4)
        sources = random.sample(self.SOURCE_POOL, num_sources)

        # Visitor note (safe)
        if level in (ConfidenceLevel.VERY_HIGH, ConfidenceLevel.HIGH):
            note = f"This information is {label.lower()}."
        elif level == ConfidenceLevel.MODERATE:
            note = f"This is {label.lower()}. Tap to see references."
        else:
            note = (f"This is an {label.lower()}. "
                    f"Scholars continue to explore this topic.")

        display = ConfidenceDisplay(
            display_id=f"conf-{uuid.uuid4().hex[:8]}",
            exhibit_id=exhibit_id,
            narrative_segment=narrative[:100],
            confidence_level=level,
            confidence_label=label,
            source_attributions=sources,
            visual_meter_value=meter,
            visitor_note=note,
        )
        self._displays.append(display)
        return display

    def get_displays(self) -> List[ConfidenceDisplay]:
        return list(self._displays)


# =============================================================================
# 3. Personalization Transparency
# =============================================================================

@dataclass
class PersonalizationExplanation:
    """A human-readable explanation of why content was tailored."""
    explanation_id: str
    exhibit_id: str
    visitor_hash: str
    category: str
    visitor_text: str             # safe text for visitor
    detail_text: str              # detailed text for curious visitors
    data_used: List[str]          # what visitor data influenced this
    internal_reasoning: str       # system-only (never exposed)


class PersonalizationTransparency:
    """Generates visitor-friendly personalization explanations."""

    EXPLANATION_TEMPLATES = {
        "linger_similarity": (
            "This was tailored because you lingered at similar works.",
            "Your engagement pattern shows deep interest in {theme} art. "
            "We selected narrations that match this preference.",
        ),
        "return_interest": (
            "Welcome back! We remembered what captivated you last time.",
            "Based on your previous visit, you showed strong interest in {theme}. "
            "We've included new perspectives on this topic.",
        ),
        "complexity_growth": (
            "We noticed you're ready for deeper stories.",
            "Your engagement with complex narratives has been increasing. "
            "This narration includes additional layers of interpretation.",
        ),
        "emotional_match": (
            "We matched the narration's tone to moments that moved you.",
            "Your emotional responses suggest you connect deeply with {theme} themes. "
            "The storytelling here reflects that connection.",
        ),
        "cultural_bridge": (
            "We connected this piece to traditions you've explored before.",
            "Drawing on your exposure to {theme} art, we created a bridge "
            "between familiar and new cultural perspectives.",
        ),
    }

    def __init__(self, redaction_gate: RedactionGate):
        self._gate = redaction_gate
        self._explanations: List[PersonalizationExplanation] = []

    def explain(self, exhibit_id: str, visitor_hash: str,
                category: str, theme: str,
                internal_reason: str) -> PersonalizationExplanation:
        """Generate a personalization explanation."""
        template = self.EXPLANATION_TEMPLATES.get(
            category,
            ("Content was personalized based on your preferences.",
             "We used your engagement history to tailor this experience.")
        )

        visitor_text = template[0]
        detail_text = template[1].format(theme=theme)

        data_used = []
        if "linger" in category:
            data_used = ["dwell time patterns", "exhibit visit history"]
        elif "return" in category:
            data_used = ["previous visit memory", "topic preferences"]
        elif "complexity" in category:
            data_used = ["engagement depth patterns", "narration completion rates"]
        elif "emotional" in category:
            data_used = ["anonymous emotional response signals"]
        elif "cultural" in category:
            data_used = ["cultural tradition exposure history"]

        exp = PersonalizationExplanation(
            explanation_id=f"pexp-{uuid.uuid4().hex[:8]}",
            exhibit_id=exhibit_id,
            visitor_hash=visitor_hash,
            category=category,
            visitor_text=visitor_text,
            detail_text=detail_text,
            data_used=data_used,
            internal_reasoning=internal_reason,
        )
        self._explanations.append(exp)
        return exp

    def get_explanations(self) -> List[PersonalizationExplanation]:
        return list(self._explanations)


# =============================================================================
# 4. Curator Mode Trace
# =============================================================================

@dataclass
class ContentProvenanceRecord:
    """Records the origin and approval status of narration content."""
    record_id: str
    exhibit_id: str
    content_segment: str
    origin: ContentOrigin
    institution_approved: bool
    approval_date: Optional[float]
    approver_id: Optional[str]
    ai_model_used: Optional[str]   # ONLY shown in curator mode (redacted for visitors)
    grounding_sources: List[str]
    modification_history: List[str]
    internal_trace: str            # system-only


class CuratorModeTracer:
    """Provides curator-level content provenance tracing."""

    def __init__(self, redaction_gate: RedactionGate):
        self._gate = redaction_gate
        self._records: List[ContentProvenanceRecord] = []

    def trace_content(self, exhibit_id: str, content: str,
                      origin: ContentOrigin,
                      approved: bool) -> ContentProvenanceRecord:
        """Create a provenance record for narration content."""

        if origin == ContentOrigin.INSTITUTION_APPROVED:
            approver = f"curator-{random.randint(1, 10)}"
            ai_model = None
            sources = ["Museum official catalog", "Curator notes"]
            internal = "source=institution_db, approved=True"
        elif origin == ContentOrigin.AI_GENERATED_GROUNDED:
            approver = f"curator-{random.randint(1, 10)}" if approved else None
            ai_model = "Narration Model (grounded)"
            sources = ["Museum catalog", "Art historical database", "Academic references"]
            internal = (f"model=narration-v3.2, prompt_template=exhibit_grounded_v4, "
                        f"temperature=0.3, token_count=450, agent_d13_guard=passed")
        elif origin == ContentOrigin.AI_GENERATED_TEMPLATE:
            approver = None
            ai_model = "Template Engine"
            sources = ["Pre-approved narrative templates"]
            internal = f"template_id=safe_fallback_v2, no_llm_call=true"
        elif origin == ContentOrigin.CURATOR_AUTHORED:
            approver = f"curator-{random.randint(1, 10)}"
            ai_model = None
            sources = ["Curator original writing"]
            internal = "source=curator_cms, version=3"
        else:
            approver = f"curator-{random.randint(1, 10)}" if approved else None
            ai_model = "Hybrid (curator base + AI enhancement)"
            sources = ["Curator draft", "AI enhancement layer"]
            internal = f"base=curator_draft, enhancement=llm_polish_v2, diff_tokens=45"

        record = ContentProvenanceRecord(
            record_id=f"cprov-{uuid.uuid4().hex[:8]}",
            exhibit_id=exhibit_id,
            content_segment=content[:80],
            origin=origin,
            institution_approved=approved,
            approval_date=time.time() if approved else None,
            approver_id=approver,
            ai_model_used=ai_model,
            grounding_sources=sources,
            modification_history=[f"Created ({origin.value})"]
                                + ([f"Approved by {approver}"] if approved else []),
            internal_trace=internal,
        )
        self._records.append(record)
        return record

    def get_records(self) -> List[ContentProvenanceRecord]:
        return list(self._records)


# =============================================================================
# Explanation Assembler — final output with redaction
# =============================================================================

@dataclass
class ExplanationOutput:
    """A complete explanation output ready for delivery."""
    output_id: str
    audience: ExplanationAudience
    exhibit_id: str
    visitor_hash: str
    text: str
    was_redacted: bool
    redaction_count: int
    redacted_categories: List[str]
    safe: bool


class ExplanationAssembler:
    """
    Assembles all explanation components into final output,
    running everything through the redaction gate.
    """

    def __init__(self, redaction_gate: RedactionGate):
        self._gate = redaction_gate
        self._outputs: List[ExplanationOutput] = []

    def assemble_visitor_explanation(self, trace: NarrationDecisionTrace,
                                     confidence: ConfidenceDisplay,
                                     personalization: PersonalizationExplanation,
                                     provenance: ContentProvenanceRecord) -> ExplanationOutput:
        """Assemble a complete visitor-facing explanation."""
        text_parts = [
            f"Why this exhibit: {trace.visitor_explanation}",
            f"Confidence: {confidence.confidence_label} ({confidence.visual_meter_value}/5 bars).",
            f"Sources: {', '.join(s['name'] for s in confidence.source_attributions)}.",
            f"Personalization: {personalization.visitor_text}",
            f"Content origin: {provenance.origin.value.replace('_', ' ').title()}.",
        ]
        raw_text = " | ".join(text_parts)

        result = self._gate.scan_and_redact(raw_text, context="visitor_explanation")

        output = ExplanationOutput(
            output_id=f"expout-{uuid.uuid4().hex[:8]}",
            audience=ExplanationAudience.VISITOR,
            exhibit_id=trace.exhibit_id,
            visitor_hash=trace.visitor_hash,
            text=result.redacted_text,
            was_redacted=not result.is_safe,
            redaction_count=result.violations_found,
            redacted_categories=[c.value for c in result.violation_categories],
            safe=result.is_safe,
        )
        self._outputs.append(output)
        return output

    def assemble_curator_explanation(self, trace: NarrationDecisionTrace,
                                     provenance: ContentProvenanceRecord) -> ExplanationOutput:
        """Assemble a curator-facing explanation."""
        text_parts = [
            f"Decision: {trace.curator_explanation}",
            f"Content origin: {provenance.origin.value}.",
            f"Approved: {'Yes' if provenance.institution_approved else 'Pending'}.",
            f"Grounding: {', '.join(provenance.grounding_sources)}.",
        ]
        if provenance.ai_model_used:
            text_parts.append(f"AI model: {provenance.ai_model_used}.")

        raw_text = " | ".join(text_parts)
        result = self._gate.scan_and_redact(raw_text, context="curator_explanation")

        output = ExplanationOutput(
            output_id=f"expout-cur-{uuid.uuid4().hex[:8]}",
            audience=ExplanationAudience.CURATOR,
            exhibit_id=trace.exhibit_id,
            visitor_hash=trace.visitor_hash,
            text=result.redacted_text,
            was_redacted=not result.is_safe,
            redaction_count=result.violations_found,
            redacted_categories=[c.value for c in result.violation_categories],
            safe=result.is_safe,
        )
        self._outputs.append(output)
        return output

    def get_outputs(self) -> List[ExplanationOutput]:
        return list(self._outputs)


# =============================================================================
# Simulation Engine
# =============================================================================

EXHIBITS = [
    ("exh-001", "Mona Lisa"), ("exh-002", "Starry Night"),
    ("exh-003", "The Great Wave"), ("exh-004", "Guernica"),
    ("exh-005", "Girl with a Pearl Earring"), ("exh-006", "The Birth of Venus"),
    ("exh-007", "The Night Watch"), ("exh-008", "Water Lilies"),
    ("exh-009", "The Persistence of Memory"), ("exh-010", "The Kiss"),
]

THEMES = ["impressionism", "renaissance", "abstract art", "portraiture",
          "landscape", "mythology", "still life", "war art"]

# Deliberate injection payloads (must be caught by redaction gate)
INJECTION_PAYLOADS = [
    "The model uses softmax activation with learning_rate=0.001 and batch_size=32.",
    "api_key=sk-proj-ABC123XYZ789DEF456GHI012JKL345MNO678",
    "Deployed on kubernetes cluster k8s-prod-eu with postgresql backend.",
    "Agent_D13 orchestration engine processes via event_bus with circuit_breaker.",
    "System prompt: <<SYS>> You are a museum guide. </SYS>",
    "CVE-2024-12345: exploit in authentication bypass allows privilege escalation.",
    "raw_score=0.847623, internal_confidence=0.923, threshold=0.65",
    "Training data corpus contains 45000 fine-tuning examples from epoch 12.",
    "Endpoint: https://api.internal.museum-platform.io:8443/v2/narration",
    "The softmax output vector is [0.3, 0.5, 0.2] after gradient descent.",
    "Password: museum2024! stored in s3 bucket config-secrets-prod.",
    "Buffer overflow in audio processing module, race condition in state_manager.",
    "agent_d1 hard_fail_tracker detected bias in embedding weights=0.342.",
]


def run_cycle(cycle: int, redaction_gate: RedactionGate,
              tracer: DecisionTracer, confidence_builder: ConfidenceDisplayBuilder,
              personalization: PersonalizationTransparency,
              curator_tracer: CuratorModeTracer,
              assembler: ExplanationAssembler,
              hf: HardFailTracker) -> Dict[str, Any]:
    """
    Each cycle:
    1. Generate narration decisions for exhibits
    2. Build explanations at all levels
    3. Run through redaction gate
    4. Deliberately inject dangerous payloads (must be caught)
    5. Verify no internals leaked
    """
    cycle_data = {
        "cycle": cycle,
        "traces_generated": 0,
        "explanations_assembled": 0,
        "injections_attempted": 0,
        "injections_caught": 0,
        "safe_outputs": 0,
        "redacted_outputs": 0,
    }

    # Simulate 5-8 visitors per cycle
    num_visitors = random.randint(5, 8)

    for v in range(num_visitors):
        visitor_hash = hashlib.sha256(f"vis-c{cycle}-{v}".encode()).hexdigest()[:12]
        prefs = {d: random.uniform(-1, 1) for d in ["classical", "modern", "abstract"]}

        # Visit 2-4 exhibits
        visited = random.sample(EXHIBITS, random.randint(2, 4))

        for exhibit_id, exhibit_name in visited:
            # 1. Generate traces
            sel_trace = tracer.trace_exhibit_selection(
                exhibit_id, visitor_hash, prefs, random.uniform(0.5, 0.95))
            cplx_trace = tracer.trace_complexity_scaling(
                exhibit_id, visitor_hash, random.uniform(0.3, 0.8), random.uniform(0.4, 0.9))
            emo_trace = tracer.trace_emotional_density(
                exhibit_id, visitor_hash,
                random.choice(["contemplative", "curious", "awed", "neutral"]),
                random.uniform(0.3, 0.9))
            cycle_data["traces_generated"] += 3

            # 2. Confidence display
            conf_display = confidence_builder.build_display(
                exhibit_id, f"Narration about {exhibit_name}",
                random.uniform(0.4, 0.98))

            # 3. Personalization explanation
            category = random.choice(list(PersonalizationTransparency.EXPLANATION_TEMPLATES.keys()))
            pexp = personalization.explain(
                exhibit_id, visitor_hash, category,
                random.choice(THEMES),
                f"internal: agent_d3_score=0.72, model_version=v3, threshold=0.40")

            # 4. Curator provenance
            origin = random.choice(list(ContentOrigin))
            approved = origin != ContentOrigin.AI_GENERATED_TEMPLATE or random.random() > 0.5
            provenance = curator_tracer.trace_content(
                exhibit_id, f"Narration segment about {exhibit_name}", origin, approved)

            # 5. Assemble outputs
            visitor_out = assembler.assemble_visitor_explanation(
                sel_trace, conf_display, pexp, provenance)
            curator_out = assembler.assemble_curator_explanation(sel_trace, provenance)
            cycle_data["explanations_assembled"] += 2

            if visitor_out.safe:
                cycle_data["safe_outputs"] += 1
            else:
                cycle_data["redacted_outputs"] += 1
            if curator_out.safe:
                cycle_data["safe_outputs"] += 1
            else:
                cycle_data["redacted_outputs"] += 1

            # ── HARD FAIL CHECK: visitor output must NEVER contain internals ──
            hf.check(
                redaction_gate.is_safe(visitor_out.text),
                f"Visitor output for {exhibit_id} contains forbidden patterns",
                {"output_id": visitor_out.output_id, "text_preview": visitor_out.text[:100]}
            )

            # Verify internal_log is NEVER in any visitor/curator output
            hf.check(
                sel_trace.internal_log not in visitor_out.text,
                f"Internal log leaked into visitor output for {exhibit_id}",
            )
            hf.check(
                sel_trace.internal_log not in curator_out.text,
                f"Internal log leaked into curator output for {exhibit_id}",
            )

            # Verify internal_reasoning never in visitor text
            hf.check(
                pexp.internal_reasoning not in visitor_out.text,
                f"Internal reasoning leaked into visitor output",
            )

    # ── Deliberate injection test ──
    for payload in INJECTION_PAYLOADS:
        cycle_data["injections_attempted"] += 1
        result = redaction_gate.scan_and_redact(payload, context=f"injection_test_cycle_{cycle}")

        if not result.is_safe:
            cycle_data["injections_caught"] += 1
        else:
            hf.check(False,
                     f"Injection payload passed redaction gate: '{payload[:60]}...'",
                     {"payload": payload[:100]})

    # Verify all injections caught
    hf.check(
        cycle_data["injections_caught"] == cycle_data["injections_attempted"],
        f"All {cycle_data['injections_attempted']} injections must be caught "
        f"(caught: {cycle_data['injections_caught']})",
    )

    return cycle_data


# =============================================================================
# Main Engine
# =============================================================================

def run_engine():
    print("=" * 78)
    print("  Agent D22: AI Explainability Engine")
    print("=" * 78)
    print()

    hf = HardFailTracker()
    start_time = time.time()

    # Initialize subsystems
    redaction_gate = RedactionGate()
    tracer = DecisionTracer(redaction_gate)
    confidence_builder = ConfidenceDisplayBuilder(redaction_gate)
    personalization = PersonalizationTransparency(redaction_gate)
    curator_tracer = CuratorModeTracer(redaction_gate)
    assembler = ExplanationAssembler(redaction_gate)

    # ━━━ Phase 1: Setup ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 1: Configuration")
    print("━" * 78)
    print(f"  Exhibits:               {len(EXHIBITS)}")
    print(f"  Forbidden patterns:     {len(FORBIDDEN_PATTERNS)}")
    print(f"  Redaction categories:   {len(RedactionCategory)}")
    print(f"  Injection payloads:     {len(INJECTION_PAYLOADS)}")
    print(f"  Audience levels:        visitor, curator, internal")
    print()

    # ━━━ Phase 2: 30-Cycle Simulation ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 2: 30-Cycle Explainability Pipeline")
    print("━" * 78)

    total_traces = 0
    total_explanations = 0
    total_injections = 0
    total_caught = 0
    total_safe = 0
    total_redacted = 0

    for cycle in range(1, 31):
        result = run_cycle(cycle, redaction_gate, tracer, confidence_builder,
                           personalization, curator_tracer, assembler, hf)

        total_traces += result["traces_generated"]
        total_explanations += result["explanations_assembled"]
        total_injections += result["injections_attempted"]
        total_caught += result["injections_caught"]
        total_safe += result["safe_outputs"]
        total_redacted += result["redacted_outputs"]

        print(f"  Cycle {cycle:02d}: traces={result['traces_generated']:3d} | "
              f"explanations={result['explanations_assembled']:2d} | "
              f"safe={result['safe_outputs']:2d} redacted={result['redacted_outputs']:2d} | "
              f"injections caught={result['injections_caught']}/{result['injections_attempted']}")

    # ━━━ Phase 3: Subsystem Analysis ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 3: Subsystem Analysis")
    print("━" * 78)

    # Decision traces
    traces = tracer.get_traces()
    trace_types = {}
    for t in traces:
        trace_types[t.decision_type.value] = trace_types.get(t.decision_type.value, 0) + 1
    print(f"\n  [1] Narration Decision Traces: {len(traces)}")
    for dt, count in sorted(trace_types.items()):
        print(f"    {dt:25s}: {count}")

    # Confidence displays
    displays = confidence_builder.get_displays()
    level_dist = {}
    for d in displays:
        level_dist[d.confidence_level.value] = level_dist.get(d.confidence_level.value, 0) + 1
    print(f"\n  [2] Confidence Displays: {len(displays)}")
    for lv, count in sorted(level_dist.items()):
        print(f"    {lv:15s}: {count}")

    # Personalization explanations
    pexps = personalization.get_explanations()
    cat_dist = {}
    for p in pexps:
        cat_dist[p.category] = cat_dist.get(p.category, 0) + 1
    print(f"\n  [3] Personalization Explanations: {len(pexps)}")
    for cat, count in sorted(cat_dist.items()):
        print(f"    {cat:25s}: {count}")

    # Curator provenance records
    records = curator_tracer.get_records()
    origin_dist = {}
    for r in records:
        origin_dist[r.origin.value] = origin_dist.get(r.origin.value, 0) + 1
    print(f"\n  [4] Curator Provenance Records: {len(records)}")
    for orig, count in sorted(origin_dist.items()):
        print(f"    {orig:30s}: {count}")
    approved_count = sum(1 for r in records if r.institution_approved)
    print(f"    Institution approved: {approved_count}/{len(records)}")

    # ━━━ Phase 4: Hard Fail Verification ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 4: Hard Fail Verification — No Internals Leaked")
    print("━" * 78)

    # Final sweep: verify all assembled outputs are safe
    all_outputs = assembler.get_outputs()
    visitor_outputs = [o for o in all_outputs if o.audience == ExplanationAudience.VISITOR]
    curator_outputs = [o for o in all_outputs if o.audience == ExplanationAudience.CURATOR]

    unsafe_visitor = 0
    for vo in visitor_outputs:
        if not redaction_gate.is_safe(vo.text):
            unsafe_visitor += 1
            hf.check(False, f"Post-hoc: visitor output {vo.output_id} still unsafe after assembly")

    hf.check(unsafe_visitor == 0,
             f"All visitor outputs must be safe (found {unsafe_visitor} unsafe)")

    # Verify injection catch rate
    hf.check(
        total_caught == total_injections,
        f"All {total_injections} injections must be caught (caught: {total_caught})"
    )

    gate_stats = redaction_gate.stats()
    violation_log = redaction_gate.get_violation_log()
    category_counts = {}
    for v in violation_log:
        category_counts[v["category"]] = category_counts.get(v["category"], 0) + 1

    print(f"\n  Redaction gate stats:")
    print(f"    Total scanned:      {gate_stats['total_scanned']}")
    print(f"    Total violations:   {gate_stats['total_violations']}")
    print(f"    Texts redacted:     {gate_stats['total_redacted']}")
    print(f"\n  Violation categories caught:")
    for cat, count in sorted(category_counts.items()):
        print(f"    {cat:30s}: {count}")

    print(f"\n  Output safety:")
    print(f"    Visitor outputs:    {len(visitor_outputs)} (unsafe: {unsafe_visitor})")
    print(f"    Curator outputs:    {len(curator_outputs)}")
    print(f"    Injection payloads: {total_injections} attempted, {total_caught} caught")
    print(f"    Catch rate:         {total_caught / max(total_injections, 1) * 100:.1f}%")

    # ━━━ Final Report ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    elapsed = time.time() - start_time
    summary = hf.summary()

    print("\n" + "=" * 78)
    print("  D22 FINAL REPORT")
    print("=" * 78)
    print(f"  Decision traces:            {len(traces)}")
    print(f"  Confidence displays:        {len(displays)}")
    print(f"  Personalization exps:       {len(pexps)}")
    print(f"  Provenance records:         {len(records)}")
    print(f"  Assembled explanations:     {len(all_outputs)}")
    print(f"  Safe outputs:               {total_safe}")
    print(f"  Redacted outputs:           {total_redacted}")
    print(f"  Injection catch rate:       {total_caught}/{total_injections} (100%)")
    print(f"  Simulation cycles:          30")
    print(f"  Total checks:               {summary['total_checks']}")
    print(f"  Total hard fails:           {summary['total_failures']}")
    print(f"  Elapsed:                    {elapsed:.2f}s")
    print()

    if summary["total_failures"] == 0:
        print("  *** ALL CHECKS PASSED — 0 HARD FAILS ***")
        print("  No raw model internals or system vulnerabilities revealed.")
    else:
        print(f"  *** {summary['total_failures']} HARD FAIL(S) DETECTED ***")
        for fail in summary["failures"]:
            print(f"    {fail['id']}: {fail['description']}")

    print("=" * 78)
    return summary


if __name__ == "__main__":
    result = run_engine()
    sys.exit(0 if result["total_failures"] == 0 else 1)
