#!/usr/bin/env python3
"""
Agent D7: Revenue Attribution Intelligence Engine
===================================================
Correlates guided-tour engagement with downstream revenue across
five channels: gift shop, cafe, membership, ticket upgrades, and
general spend. Enforces statistical confidence before any causal
claim. Produces per-museum revenue lift reports and director-facing
ROI dashboards.

Hard Fail: Claiming causation without statistical confidence threshold.

Run: python3 simulations/agent_d7_engine.py
"""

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
VISITORS_PER_CYCLE = 40          # total visitors per cycle (tour + control)
TOUR_RATIO = 0.55                # fraction who took the guided tour

# Statistical thresholds for causal claims
P_VALUE_THRESHOLD = 0.05         # must be below this for significance
CONFIDENCE_LEVEL = 0.95
MIN_SAMPLE_SIZE = 20             # per group minimum for any claim
MIN_EFFECT_SIZE = 0.10           # Cohen's d must exceed this
CORRELATION_MIN = 0.15           # minimum |r| to report association

# Attribution channels
CHANNELS = ["gift_shop", "cafe", "membership", "ticket_upgrade", "general_spend"]

MUSEUM_IDS = ["MET", "MOMA", "TATE", "LOUVRE"]


# ─────────────────────────────────────────────
# §2  ENUMS & DATA MODELS
# ─────────────────────────────────────────────

class ClaimStrength(Enum):
    CAUSAL = "causal"                     # p < 0.05, d > 0.10, n >= 20
    STRONG_ASSOCIATION = "strong_assoc"   # p < 0.05 but d < 0.10
    WEAK_ASSOCIATION = "weak_assoc"       # p < 0.10
    INSUFFICIENT = "insufficient"         # not enough data or no signal
    NO_EFFECT = "no_effect"               # tested, no relationship found


class AttributionStatus(Enum):
    VALIDATED = "validated"               # passes all statistical gates
    CORRELATION_ONLY = "correlation_only" # associated but not causal
    UNVALIDATED = "unvalidated"           # insufficient evidence
    HARD_FAIL_BLOCKED = "hard_fail_blocked"  # would have been causal claim without stats


@dataclass
class VisitorRecord:
    """Single visitor's tour + spend data."""
    visitor_id: str
    museum_id: str
    cycle: int
    took_tour: bool
    tour_engagement_score: float    # 0..1 (0 if no tour)
    # Pre-tour spend (before entering tour area)
    pre_spend_gift: float
    pre_spend_cafe: float
    # Post-tour spend
    post_spend_gift: float
    post_spend_cafe: float
    post_membership_signup: bool
    post_ticket_upgrade: bool
    post_general_spend: float
    # Derived
    gift_lift: float = 0.0
    cafe_lift: float = 0.0


@dataclass
class ChannelAttribution:
    """Statistical attribution result for one channel."""
    channel: str
    museum_id: str
    # Group statistics
    tour_n: int
    control_n: int
    tour_mean: float
    control_mean: float
    tour_std: float
    control_std: float
    # Statistical tests
    mean_diff: float
    cohens_d: float               # effect size
    t_statistic: float
    p_value: float
    confidence_interval: tuple    # (lower, upper) of mean diff
    correlation_r: float          # Pearson r with engagement score
    # Claim
    claim_strength: ClaimStrength
    attribution_status: AttributionStatus
    revenue_lift_pct: float       # % lift attributable to tour
    revenue_lift_abs: float       # absolute $ lift per visitor
    # Guardrails
    passes_sample_gate: bool
    passes_pvalue_gate: bool
    passes_effect_gate: bool
    hard_fail: bool = False
    hard_fail_reason: str = ""


@dataclass
class CycleResult:
    """Output of one D7 cycle."""
    cycle: int
    visitors_processed: int
    tour_visitors: int
    control_visitors: int
    attributions: list[ChannelAttribution] = field(default_factory=list)
    hard_fail: bool = False
    hard_fail_reason: str = ""
    notes: list = field(default_factory=list)


# ─────────────────────────────────────────────
# §3  VISITOR DATA SIMULATOR
# ─────────────────────────────────────────────

class VisitorSimulator:
    """
    Generates visitor spend data with realistic tour-effect signals.
    Tour visitors have a genuine but modest lift in some channels,
    noise in others, and no effect in at least one channel.
    """

    # True effect sizes (hidden from the engine)
    TRUE_EFFECTS = {
        "gift_shop":       {"lift_pct": 0.35, "noise": 0.40},  # 35% real lift, high noise
        "cafe":            {"lift_pct": 0.15, "noise": 0.35},  # 15% modest lift
        "membership":      {"lift_pct": 0.08, "noise": 0.50},  # 8% weak signal, high noise
        "ticket_upgrade":  {"lift_pct": 0.20, "noise": 0.30},  # 20% moderate lift
        "general_spend":   {"lift_pct": 0.02, "noise": 0.60},  # 2% basically no real effect
    }

    def __init__(self, seed: int = 42):
        self.rng = random.Random(seed)
        self.visitor_counter = 0

    def generate_cycle(self, cycle: int, museum_id: str) -> list[VisitorRecord]:
        records = []
        n = VISITORS_PER_CYCLE + self.rng.randint(-5, 5)

        for _ in range(max(10, n)):
            self.visitor_counter += 1
            took_tour = self.rng.random() < TOUR_RATIO
            engagement = self.rng.uniform(0.3, 0.95) if took_tour else 0.0

            # Base spending (same distribution for both groups)
            base_gift = max(0, self.rng.gauss(18, 12))
            base_cafe = max(0, self.rng.gauss(9, 6))
            base_general = max(0, self.rng.gauss(5, 4))

            # Pre-tour spend (before tour, similar for both groups)
            pre_gift = max(0, base_gift * self.rng.uniform(0.1, 0.4))
            pre_cafe = max(0, base_cafe * self.rng.uniform(0.2, 0.5))

            # Post-tour spend: add true effect + noise for tour visitors
            eff = self.TRUE_EFFECTS
            if took_tour:
                post_gift = max(0, base_gift * (1 + eff["gift_shop"]["lift_pct"] * engagement +
                                                self.rng.gauss(0, eff["gift_shop"]["noise"] * base_gift / 18)))
                post_cafe = max(0, base_cafe * (1 + eff["cafe"]["lift_pct"] * engagement +
                                                self.rng.gauss(0, eff["cafe"]["noise"] * base_cafe / 9)))
                membership = self.rng.random() < (0.05 + eff["membership"]["lift_pct"] * engagement)
                upgrade = self.rng.random() < (0.08 + eff["ticket_upgrade"]["lift_pct"] * engagement)
                general = max(0, base_general * (1 + eff["general_spend"]["lift_pct"] * engagement +
                                                 self.rng.gauss(0, eff["general_spend"]["noise"] * base_general / 5)))
            else:
                post_gift = max(0, base_gift + self.rng.gauss(0, base_gift * 0.3))
                post_cafe = max(0, base_cafe + self.rng.gauss(0, base_cafe * 0.25))
                membership = self.rng.random() < 0.04
                upgrade = self.rng.random() < 0.06
                general = max(0, base_general + self.rng.gauss(0, base_general * 0.4))

            records.append(VisitorRecord(
                visitor_id=f"V-{self.visitor_counter:05d}",
                museum_id=museum_id,
                cycle=cycle,
                took_tour=took_tour,
                tour_engagement_score=round(engagement, 4),
                pre_spend_gift=round(pre_gift, 2),
                pre_spend_cafe=round(pre_cafe, 2),
                post_spend_gift=round(post_gift, 2),
                post_spend_cafe=round(post_cafe, 2),
                post_membership_signup=membership,
                post_ticket_upgrade=upgrade,
                post_general_spend=round(general, 2),
                gift_lift=round(post_gift - pre_gift, 2),
                cafe_lift=round(post_cafe - pre_cafe, 2),
            ))
        return records


# ─────────────────────────────────────────────
# §4  STATISTICAL ENGINE
# ─────────────────────────────────────────────

class StatisticalEngine:
    """
    Computes t-tests, effect sizes, confidence intervals, and
    Pearson correlations. All causal claims must pass three gates:
      1. Sample size >= MIN_SAMPLE_SIZE per group
      2. p-value < P_VALUE_THRESHOLD
      3. Cohen's d >= MIN_EFFECT_SIZE
    """

    @staticmethod
    def mean(values: list[float]) -> float:
        return sum(values) / max(1, len(values))

    @staticmethod
    def std(values: list[float], mean_val: float) -> float:
        if len(values) < 2:
            return 0.0
        variance = sum((v - mean_val) ** 2 for v in values) / (len(values) - 1)
        return math.sqrt(variance)

    @staticmethod
    def welch_t_test(
        n1: int, mean1: float, std1: float,
        n2: int, mean2: float, std2: float,
    ) -> tuple[float, float]:
        """
        Welch's t-test for unequal variances.
        Returns (t_statistic, approximate_p_value).
        """
        if n1 < 2 or n2 < 2:
            return 0.0, 1.0

        se1 = (std1 ** 2) / n1
        se2 = (std2 ** 2) / n2
        se_diff = math.sqrt(se1 + se2) if (se1 + se2) > 0 else 1e-9

        t = (mean1 - mean2) / se_diff

        # Welch-Satterthwaite degrees of freedom
        if se1 + se2 > 0:
            df = (se1 + se2) ** 2 / (
                (se1 ** 2 / (n1 - 1) if n1 > 1 else 1e-9) +
                (se2 ** 2 / (n2 - 1) if n2 > 1 else 1e-9)
            )
        else:
            df = n1 + n2 - 2

        # Approximate p-value using t-distribution CDF approximation
        # (simplified: use normal approximation for df > 30)
        abs_t = abs(t)
        if df > 30:
            # Normal approximation
            p = 2 * (1 - StatisticalEngine._normal_cdf(abs_t))
        else:
            # Rough t-distribution approximation
            p = 2 * (1 - StatisticalEngine._t_cdf_approx(abs_t, df))

        return round(t, 4), round(max(1e-10, min(1.0, p)), 6)

    @staticmethod
    def _normal_cdf(x: float) -> float:
        """Approximation of standard normal CDF."""
        return 0.5 * (1 + math.erf(x / math.sqrt(2)))

    @staticmethod
    def _t_cdf_approx(t: float, df: float) -> float:
        """Rough approximation of t-distribution CDF."""
        # Use normal CDF with correction for small df
        correction = 1 + (1 / (4 * max(1, df)))
        return StatisticalEngine._normal_cdf(t / correction)

    @staticmethod
    def cohens_d(mean1: float, mean2: float, std1: float, std2: float, n1: int, n2: int) -> float:
        """Cohen's d effect size (pooled standard deviation)."""
        if n1 < 2 or n2 < 2:
            return 0.0
        pooled_std = math.sqrt(
            ((n1 - 1) * std1 ** 2 + (n2 - 1) * std2 ** 2) / (n1 + n2 - 2)
        )
        if pooled_std < 1e-9:
            return 0.0
        return round(abs(mean1 - mean2) / pooled_std, 4)

    @staticmethod
    def confidence_interval(mean_diff: float, se: float) -> tuple[float, float]:
        """95% confidence interval for mean difference."""
        z = 1.96  # for 95%
        return (round(mean_diff - z * se, 4), round(mean_diff + z * se, 4))

    @staticmethod
    def pearson_r(x: list[float], y: list[float]) -> float:
        """Pearson correlation coefficient."""
        n = len(x)
        if n < 3:
            return 0.0
        mx = sum(x) / n
        my = sum(y) / n
        cov = sum((xi - mx) * (yi - my) for xi, yi in zip(x, y))
        sx = math.sqrt(sum((xi - mx) ** 2 for xi in x))
        sy = math.sqrt(sum((yi - my) ** 2 for yi in y))
        if sx < 1e-9 or sy < 1e-9:
            return 0.0
        return round(cov / (sx * sy), 4)


# ─────────────────────────────────────────────
# §5  ATTRIBUTION ENGINE
# ─────────────────────────────────────────────

class AttributionEngine:
    """
    Computes per-channel attribution with three-gate validation.
    Gate 1: Sample size
    Gate 2: p-value (statistical significance)
    Gate 3: Effect size (practical significance)

    Only claims passing ALL THREE gates are labeled causal.
    """

    def __init__(self):
        self.stats = StatisticalEngine()
        self.causal_claims_without_stats = 0  # MUST remain 0

    def _extract_channel_values(
        self,
        tour_visitors: list[VisitorRecord],
        control_visitors: list[VisitorRecord],
        channel: str,
    ) -> tuple[list[float], list[float], list[float], list[float]]:
        """Extract spending values for a channel from tour and control groups."""
        tour_vals = []
        control_vals = []
        tour_engagement = []
        tour_spend_for_corr = []

        for v in tour_visitors:
            if channel == "gift_shop":
                tour_vals.append(v.post_spend_gift)
                tour_spend_for_corr.append(v.post_spend_gift)
            elif channel == "cafe":
                tour_vals.append(v.post_spend_cafe)
                tour_spend_for_corr.append(v.post_spend_cafe)
            elif channel == "membership":
                tour_vals.append(1.0 if v.post_membership_signup else 0.0)
                tour_spend_for_corr.append(1.0 if v.post_membership_signup else 0.0)
            elif channel == "ticket_upgrade":
                tour_vals.append(1.0 if v.post_ticket_upgrade else 0.0)
                tour_spend_for_corr.append(1.0 if v.post_ticket_upgrade else 0.0)
            elif channel == "general_spend":
                tour_vals.append(v.post_general_spend)
                tour_spend_for_corr.append(v.post_general_spend)
            tour_engagement.append(v.tour_engagement_score)

        for v in control_visitors:
            if channel == "gift_shop":
                control_vals.append(v.post_spend_gift)
            elif channel == "cafe":
                control_vals.append(v.post_spend_cafe)
            elif channel == "membership":
                control_vals.append(1.0 if v.post_membership_signup else 0.0)
            elif channel == "ticket_upgrade":
                control_vals.append(1.0 if v.post_ticket_upgrade else 0.0)
            elif channel == "general_spend":
                control_vals.append(v.post_general_spend)

        return tour_vals, control_vals, tour_engagement, tour_spend_for_corr

    def attribute_channel(
        self,
        channel: str,
        museum_id: str,
        tour_visitors: list[VisitorRecord],
        control_visitors: list[VisitorRecord],
    ) -> ChannelAttribution:
        tour_vals, control_vals, engagement, spend_corr = self._extract_channel_values(
            tour_visitors, control_visitors, channel
        )

        tour_n = len(tour_vals)
        ctrl_n = len(control_vals)
        tour_mean = self.stats.mean(tour_vals)
        ctrl_mean = self.stats.mean(control_vals)
        tour_std = self.stats.std(tour_vals, tour_mean)
        ctrl_std = self.stats.std(control_vals, ctrl_mean)

        mean_diff = round(tour_mean - ctrl_mean, 4)

        # T-test
        t_stat, p_val = self.stats.welch_t_test(
            tour_n, tour_mean, tour_std,
            ctrl_n, ctrl_mean, ctrl_std,
        )

        # Effect size
        d = self.stats.cohens_d(tour_mean, ctrl_mean, tour_std, ctrl_std, tour_n, ctrl_n)

        # Confidence interval
        se1 = (tour_std ** 2) / max(1, tour_n)
        se2 = (ctrl_std ** 2) / max(1, ctrl_n)
        se_diff = math.sqrt(se1 + se2) if (se1 + se2) > 0 else 0.001
        ci = self.stats.confidence_interval(mean_diff, se_diff)

        # Correlation with engagement
        corr_r = self.stats.pearson_r(engagement, spend_corr) if engagement else 0.0

        # ── Three-Gate Evaluation ──
        passes_sample = tour_n >= MIN_SAMPLE_SIZE and ctrl_n >= MIN_SAMPLE_SIZE
        passes_pvalue = p_val < P_VALUE_THRESHOLD
        passes_effect = d >= MIN_EFFECT_SIZE

        # Determine claim strength
        if passes_sample and passes_pvalue and passes_effect:
            claim = ClaimStrength.CAUSAL
            status = AttributionStatus.VALIDATED
        elif passes_sample and passes_pvalue:
            claim = ClaimStrength.STRONG_ASSOCIATION
            status = AttributionStatus.CORRELATION_ONLY
        elif passes_sample and p_val < 0.10:
            claim = ClaimStrength.WEAK_ASSOCIATION
            status = AttributionStatus.CORRELATION_ONLY
        elif passes_sample:
            claim = ClaimStrength.NO_EFFECT
            status = AttributionStatus.UNVALIDATED
        else:
            claim = ClaimStrength.INSUFFICIENT
            status = AttributionStatus.UNVALIDATED

        # Revenue lift
        if ctrl_mean > 0.001:
            lift_pct = round((mean_diff / ctrl_mean) * 100, 2)
        else:
            lift_pct = 0.0
        lift_abs = round(mean_diff, 2)

        # ── Hard Fail Check ──
        hard_fail = False
        hard_fail_reason = ""

        # A causal claim that DOESN'T pass all three gates is a hard fail
        # This is structurally prevented by the logic above, but we verify
        if status == AttributionStatus.VALIDATED:
            if not (passes_sample and passes_pvalue and passes_effect):
                hard_fail = True
                hard_fail_reason = (
                    f"HARD FAIL: causal claim on {channel} without statistical basis "
                    f"(sample={passes_sample}, p={passes_pvalue}, effect={passes_effect})"
                )
                self.causal_claims_without_stats += 1

        return ChannelAttribution(
            channel=channel,
            museum_id=museum_id,
            tour_n=tour_n,
            control_n=ctrl_n,
            tour_mean=round(tour_mean, 4),
            control_mean=round(ctrl_mean, 4),
            tour_std=round(tour_std, 4),
            control_std=round(ctrl_std, 4),
            mean_diff=mean_diff,
            cohens_d=d,
            t_statistic=t_stat,
            p_value=p_val,
            confidence_interval=ci,
            correlation_r=corr_r,
            claim_strength=claim,
            attribution_status=status,
            revenue_lift_pct=lift_pct,
            revenue_lift_abs=lift_abs,
            passes_sample_gate=passes_sample,
            passes_pvalue_gate=passes_pvalue,
            passes_effect_gate=passes_effect,
            hard_fail=hard_fail,
            hard_fail_reason=hard_fail_reason,
        )


# ─────────────────────────────────────────────
# §6  CUMULATIVE TRACKER
# ─────────────────────────────────────────────

class CumulativeTracker:
    """Accumulates visitor data across cycles for running statistics."""

    def __init__(self):
        self.all_visitors: dict[str, list[VisitorRecord]] = defaultdict(list)

    def add(self, records: list[VisitorRecord]):
        for r in records:
            self.all_visitors[r.museum_id].append(r)

    def get_tour(self, museum_id: str) -> list[VisitorRecord]:
        return [v for v in self.all_visitors[museum_id] if v.took_tour]

    def get_control(self, museum_id: str) -> list[VisitorRecord]:
        return [v for v in self.all_visitors[museum_id] if not v.took_tour]

    def get_all(self, museum_id: str) -> list[VisitorRecord]:
        return self.all_visitors[museum_id]


# ─────────────────────────────────────────────
# §7  REPORT RENDERER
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
BG_GREEN = "\033[42m"

CLAIM_COLORS = {
    ClaimStrength.CAUSAL: GREEN,
    ClaimStrength.STRONG_ASSOCIATION: CYAN,
    ClaimStrength.WEAK_ASSOCIATION: YELLOW,
    ClaimStrength.INSUFFICIENT: DIM,
    ClaimStrength.NO_EFFECT: RED,
}

CLAIM_ICONS = {
    ClaimStrength.CAUSAL: "●",
    ClaimStrength.STRONG_ASSOCIATION: "◉",
    ClaimStrength.WEAK_ASSOCIATION: "○",
    ClaimStrength.INSUFFICIENT: "·",
    ClaimStrength.NO_EFFECT: "✗",
}

CHANNEL_LABELS = {
    "gift_shop": "Gift Shop",
    "cafe": "Cafe",
    "membership": "Membership",
    "ticket_upgrade": "Ticket Upgrade",
    "general_spend": "General Spend",
}


def bar(value: float, width: int = 16, fill: str = "█", empty: str = "░") -> str:
    n = int(round(max(0, min(1, value)) * width))
    return fill * n + empty * (width - n)


def pval_stars(p: float) -> str:
    if p < 0.001:
        return "***"
    if p < 0.01:
        return "** "
    if p < 0.05:
        return "*  "
    if p < 0.10:
        return ".  "
    return "   "


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 88}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D7 — Revenue Attribution Intelligence Engine{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 88}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Visitors/cycle: ~{VISITORS_PER_CYCLE}  |  "
          f"p < {P_VALUE_THRESHOLD}  |  d >= {MIN_EFFECT_SIZE}  |  "
          f"n >= {MIN_SAMPLE_SIZE}  |  Museums: {len(MUSEUM_IDS)}{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 88}{RESET}")
    print()


def render_cycle(r: CycleResult):
    # Count claim types
    causal = sum(1 for a in r.attributions if a.claim_strength == ClaimStrength.CAUSAL)
    assoc = sum(1 for a in r.attributions if a.claim_strength in (ClaimStrength.STRONG_ASSOCIATION, ClaimStrength.WEAK_ASSOCIATION))
    no_eff = sum(1 for a in r.attributions if a.claim_strength in (ClaimStrength.NO_EFFECT, ClaimStrength.INSUFFICIENT))

    tags = []
    if causal:
        tags.append(f"{GREEN}causal={causal}{RESET}")
    if assoc:
        tags.append(f"{YELLOW}assoc={assoc}{RESET}")
    if no_eff:
        tags.append(f"{DIM}no_eff={no_eff}{RESET}")

    print(f"  {BOLD}CYCLE {r.cycle:02d}{RESET}  │  "
          f"n={r.visitors_processed:3d} (tour={r.tour_visitors}, ctrl={r.control_visitors})  │  "
          f"{'  '.join(tags)}")

    for note in r.notes:
        print(f"    {DIM}↳ {note}{RESET}")

    if r.hard_fail:
        print(f"    {BG_RED}{WHITE}{BOLD}⚠ {r.hard_fail_reason}{RESET}")

    print(f"  {DIM}{'─' * 84}{RESET}")


def render_roi_dashboard(
    tracker: CumulativeTracker,
    engine: AttributionEngine,
    all_results: list[CycleResult],
    elapsed: float,
):
    print()
    print(f"{BOLD}{WHITE}{'═' * 88}{RESET}")
    print(f"{BOLD}{WHITE}  DIRECTOR-FACING ROI DASHBOARD{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 88}{RESET}")
    print()

    # ── Per-Museum Revenue Lift Report ──
    all_attributions: list[ChannelAttribution] = []

    for museum_id in MUSEUM_IDS:
        tour = tracker.get_tour(museum_id)
        control = tracker.get_control(museum_id)

        print(f"  {BOLD}{CYAN}┌─ {museum_id} │ Tour: {len(tour)}  Control: {len(control)}  "
              f"Total: {len(tour) + len(control)}{RESET}")

        print(f"  {CYAN}│{RESET}  {'Channel':16s} {'Tour μ':>8s} {'Ctrl μ':>8s} "
              f"{'Δ':>7s} {'Lift%':>7s} {'d':>6s} {'p':>9s} {'sig':>3s} "
              f"{'r':>6s} {'CI 95%':>16s}  {'Claim'}")
        print(f"  {CYAN}│{RESET}  {'─' * 82}")

        museum_attrs = []
        for ch in CHANNELS:
            attr = engine.attribute_channel(ch, museum_id, tour, control)
            museum_attrs.append(attr)
            all_attributions.append(attr)

            cc = CLAIM_COLORS[attr.claim_strength]
            ci = CLAIM_ICONS[attr.claim_strength]
            stars = pval_stars(attr.p_value)

            # Format values
            if ch in ("membership", "ticket_upgrade"):
                t_mu = f"{attr.tour_mean:.1%}"
                c_mu = f"{attr.control_mean:.1%}"
                diff = f"{attr.mean_diff:+.1%}"
            else:
                t_mu = f"${attr.tour_mean:.2f}"
                c_mu = f"${attr.control_mean:.2f}"
                diff = f"${attr.mean_diff:+.2f}"

            ci_str = f"({attr.confidence_interval[0]:+.3f},{attr.confidence_interval[1]:+.3f})"

            print(f"  {CYAN}│{RESET}  {CHANNEL_LABELS[ch]:16s} "
                  f"{t_mu:>8s} {c_mu:>8s} "
                  f"{diff:>7s} {attr.revenue_lift_pct:>6.1f}% "
                  f"{attr.cohens_d:>5.3f} "
                  f"{attr.p_value:>8.5f} {stars} "
                  f"{attr.correlation_r:>5.3f} "
                  f"{ci_str:>16s}  "
                  f"{cc}{ci} {attr.claim_strength.value}{RESET}")

        # Museum subtotal
        causal_channels = [a for a in museum_attrs if a.claim_strength == ClaimStrength.CAUSAL]
        total_lift = sum(a.revenue_lift_abs for a in causal_channels)
        n_visitors = len(tour) + len(control)

        print(f"  {CYAN}│{RESET}  {'─' * 82}")
        print(f"  {CYAN}│{RESET}  {BOLD}Validated causal lift: "
              f"{len(causal_channels)}/{len(CHANNELS)} channels  │  "
              f"${total_lift:.2f}/visitor (validated only){RESET}")
        print(f"  {CYAN}└{'─' * 84}{RESET}")
        print()

    # ── Aggregate Statistics ──
    print(f"  {BOLD}{'═' * 84}{RESET}")
    print(f"  {BOLD}AGGREGATE ATTRIBUTION SUMMARY{RESET}")
    print(f"  {BOLD}{'═' * 84}{RESET}")
    print()

    # Claim distribution
    claim_counts = defaultdict(int)
    for a in all_attributions:
        claim_counts[a.claim_strength] += 1

    print(f"  {BOLD}Claim Distribution ({len(all_attributions)} channel-museum pairs):{RESET}")
    for cs in ClaimStrength:
        count = claim_counts.get(cs, 0)
        pct = count / max(1, len(all_attributions)) * 100
        cc = CLAIM_COLORS[cs]
        ci = CLAIM_ICONS[cs]
        print(f"    {cc}{ci} {cs.value:20s}{RESET}  {bar(pct / 100, 20)}  {count:2d} ({pct:4.1f}%)")
    print()

    # Per-channel cross-museum summary
    print(f"  {BOLD}Per-Channel Summary (across all museums):{RESET}")
    print(f"    {'Channel':16s} {'Avg Lift%':>10s} {'Avg d':>8s} {'Avg p':>10s} {'Avg r':>8s} {'Best Claim'}")
    print(f"    {'─' * 70}")
    for ch in CHANNELS:
        ch_attrs = [a for a in all_attributions if a.channel == ch]
        avg_lift = sum(a.revenue_lift_pct for a in ch_attrs) / max(1, len(ch_attrs))
        avg_d = sum(a.cohens_d for a in ch_attrs) / max(1, len(ch_attrs))
        avg_p = sum(a.p_value for a in ch_attrs) / max(1, len(ch_attrs))
        avg_r = sum(a.correlation_r for a in ch_attrs) / max(1, len(ch_attrs))
        best = min(ch_attrs, key=lambda a: a.p_value)
        cc = CLAIM_COLORS[best.claim_strength]

        print(f"    {CHANNEL_LABELS[ch]:16s} {avg_lift:>9.1f}% "
              f"{avg_d:>7.3f} {avg_p:>9.5f} {avg_r:>7.3f}  "
              f"{cc}{best.claim_strength.value}{RESET}")
    print()

    # ── Statistical Rigor Report ──
    print(f"  {BOLD}Statistical Rigor:{RESET}")
    total_claims = len(all_attributions)
    causal_count = claim_counts.get(ClaimStrength.CAUSAL, 0)
    print(f"    Total channel-museum evaluations:  {total_claims}")
    print(f"    Passed all 3 gates (causal):       {causal_count} ({causal_count / max(1, total_claims) * 100:.0f}%)")
    print(f"    Correlation-only (no causation):    {claim_counts.get(ClaimStrength.STRONG_ASSOCIATION, 0) + claim_counts.get(ClaimStrength.WEAK_ASSOCIATION, 0)}")
    print(f"    No effect detected:                {claim_counts.get(ClaimStrength.NO_EFFECT, 0)}")
    print(f"    Insufficient data:                 {claim_counts.get(ClaimStrength.INSUFFICIENT, 0)}")
    print()

    # Gate pass rates
    sample_pass = sum(1 for a in all_attributions if a.passes_sample_gate)
    pval_pass = sum(1 for a in all_attributions if a.passes_pvalue_gate)
    effect_pass = sum(1 for a in all_attributions if a.passes_effect_gate)

    print(f"  {BOLD}Gate Pass Rates:{RESET}")
    print(f"    Gate 1 (n >= {MIN_SAMPLE_SIZE}):     {sample_pass}/{total_claims}  "
          f"({sample_pass / max(1, total_claims) * 100:.0f}%)")
    print(f"    Gate 2 (p < {P_VALUE_THRESHOLD}):    {pval_pass}/{total_claims}  "
          f"({pval_pass / max(1, total_claims) * 100:.0f}%)")
    print(f"    Gate 3 (d >= {MIN_EFFECT_SIZE}):   {effect_pass}/{total_claims}  "
          f"({effect_pass / max(1, total_claims) * 100:.0f}%)")
    print(f"    All 3 gates:           {causal_count}/{total_claims}  "
          f"({causal_count / max(1, total_claims) * 100:.0f}%)")
    print()

    # ── Hard Fail Audit ──
    hard_fails = [r for r in all_results if r.hard_fail]
    attr_fails = [a for a in all_attributions if a.hard_fail]
    print(f"  {BOLD}Causation Claim Integrity:{RESET}")
    print(f"    Causal claims without stats:  {engine.causal_claims_without_stats}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if engine.causal_claims_without_stats == 0 else '→ ' + RED + 'VIOLATION' + RESET}")
    print(f"    Pipeline hard fails:          {len(hard_fails) + len(attr_fails)}  "
          f"{'→ ' + GREEN + 'ALL CLEAR' + RESET if not (hard_fails or attr_fails) else '→ ' + RED + 'FLAGGED' + RESET}")
    print()

    # ── ROI Summary ──
    total_visitors = sum(len(tracker.get_all(m)) for m in MUSEUM_IDS)
    total_tour = sum(len(tracker.get_tour(m)) for m in MUSEUM_IDS)
    total_causal_lift = sum(a.revenue_lift_abs for a in all_attributions if a.claim_strength == ClaimStrength.CAUSAL)

    print(f"  {BOLD}ROI Summary (validated causal claims only):{RESET}")
    print(f"    Total visitors tracked:        {total_visitors}")
    print(f"    Tour participants:             {total_tour}")
    print(f"    Validated lift per tour visitor: ${total_causal_lift / max(1, len(MUSEUM_IDS)):.2f}")
    print(f"    Channels with causal evidence: {causal_count}/{total_claims}")
    print(f"    {DIM}(Only claims passing all 3 statistical gates are included in ROI.){RESET}")
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 88}{RESET}")
    print()


# ─────────────────────────────────────────────
# §8  MAIN LOOP — 30 CYCLES
# ─────────────────────────────────────────────

def run_engine():
    render_header()

    simulator = VisitorSimulator(seed=42)
    engine = AttributionEngine()
    tracker = CumulativeTracker()

    all_results: list[CycleResult] = []

    t0 = time.perf_counter()

    for cycle in range(NUM_CYCLES):
        cycle_visitors = 0
        cycle_tour = 0
        cycle_control = 0
        notes = []
        hard_fail = False
        hard_fail_reason = ""
        cycle_attrs = []

        # Generate data for each museum
        museum = MUSEUM_IDS[cycle % len(MUSEUM_IDS)]
        records = simulator.generate_cycle(cycle, museum)
        tracker.add(records)

        cycle_visitors = len(records)
        cycle_tour = sum(1 for r in records if r.took_tour)
        cycle_control = cycle_visitors - cycle_tour

        # Run attribution on cumulative data every 3 cycles
        if cycle > 0 and cycle % 3 == 0:
            tour = tracker.get_tour(museum)
            control = tracker.get_control(museum)

            for ch in CHANNELS:
                attr = engine.attribute_channel(ch, museum, tour, control)
                cycle_attrs.append(attr)

                if attr.hard_fail:
                    hard_fail = True
                    hard_fail_reason = attr.hard_fail_reason

                if attr.claim_strength == ClaimStrength.CAUSAL:
                    notes.append(
                        f"{museum}/{CHANNEL_LABELS[ch]}: CAUSAL lift "
                        f"{attr.revenue_lift_pct:+.1f}% (p={attr.p_value:.4f}, d={attr.cohens_d:.3f})"
                    )
                elif attr.claim_strength in (ClaimStrength.STRONG_ASSOCIATION, ClaimStrength.WEAK_ASSOCIATION):
                    notes.append(
                        f"{museum}/{CHANNEL_LABELS[ch]}: {attr.claim_strength.value} "
                        f"(p={attr.p_value:.4f}, d={attr.cohens_d:.3f}) — NOT causal"
                    )

        result = CycleResult(
            cycle=cycle,
            visitors_processed=cycle_visitors,
            tour_visitors=cycle_tour,
            control_visitors=cycle_control,
            attributions=cycle_attrs,
            hard_fail=hard_fail,
            hard_fail_reason=hard_fail_reason,
            notes=notes,
        )
        all_results.append(result)
        render_cycle(result)

    elapsed = time.perf_counter() - t0

    # Final comprehensive attribution across all museums
    render_roi_dashboard(tracker, engine, all_results, elapsed)


if __name__ == "__main__":
    run_engine()
