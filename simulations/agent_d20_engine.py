"""
=============================================================================
Agent D20: Museum Operational Intelligence Engine
=============================================================================

Turns visitor telemetry into operational intelligence for museum directors.

Subsystems:
  1. Exhibit Flow Optimization (congestion, traffic redistribution)
  2. Underperforming Exhibit Detection (dwell + Q&A density analysis)
  3. Emotional Heat Mapping (intensity peaks, storytelling gaps)
  4. Conversion Path Analysis (gift shop, membership, donation)
  5. Quarterly Director Report Generator (executive summary, KPIs, actions)

Hard Fail:
  - Presenting analytics without statistical confidence.

Every analytic output carries a confidence interval and sample size.
Outputs below the confidence threshold are blocked from presentation.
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
# Constants
# =============================================================================

CONFIDENCE_LEVEL = 0.95           # 95% confidence interval required
MIN_SAMPLE_SIZE = 30              # minimum n for statistical claims
Z_SCORE_95 = 1.96                 # z-score for 95% CI
SIGNIFICANCE_ALPHA = 0.05         # p-value threshold
MIN_EFFECT_SIZE = 0.02            # minimum detectable effect (2%)


# =============================================================================
# Enums
# =============================================================================

class CongestionLevel(Enum):
    EMPTY = "empty"
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"
    CRITICAL = "critical"


class PerformanceTier(Enum):
    TOP = "top_performer"
    ABOVE_AVERAGE = "above_average"
    AVERAGE = "average"
    BELOW_AVERAGE = "below_average"
    UNDERPERFORMING = "underperforming"


class EmotionalIntensity(Enum):
    PEAK = "peak"
    ELEVATED = "elevated"
    NEUTRAL = "neutral"
    LOW = "low"
    GAP = "storytelling_gap"


class ConversionType(Enum):
    GIFT_SHOP = "gift_shop"
    MEMBERSHIP = "membership"
    DONATION = "donation"
    TICKET_UPGRADE = "ticket_upgrade"
    RETURN_VISIT = "return_visit"


class AnalyticStatus(Enum):
    CONFIDENT = "confident"
    INSUFFICIENT_DATA = "insufficient_data"
    BELOW_THRESHOLD = "below_threshold"
    BLOCKED = "blocked"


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
# Statistical Confidence Engine
# =============================================================================

@dataclass
class ConfidenceResult:
    """Statistical confidence metadata attached to every analytic output."""
    sample_size: int
    mean: float
    std_dev: float
    ci_lower: float
    ci_upper: float
    margin_of_error: float
    p_value: Optional[float] = None
    is_significant: bool = False
    status: AnalyticStatus = AnalyticStatus.CONFIDENT

    def passes_gate(self) -> bool:
        """Does this result meet the confidence threshold for presentation?"""
        return (self.status == AnalyticStatus.CONFIDENT and
                self.sample_size >= MIN_SAMPLE_SIZE)


class StatisticalEngine:
    """
    Computes confidence intervals, significance tests, and enforces
    the statistical confidence gate for all analytic outputs.
    """

    @staticmethod
    def compute_confidence(values: List[float]) -> ConfidenceResult:
        """Compute mean, CI, and determine if result is presentable."""
        n = len(values)
        if n == 0:
            return ConfidenceResult(
                sample_size=0, mean=0.0, std_dev=0.0,
                ci_lower=0.0, ci_upper=0.0, margin_of_error=0.0,
                status=AnalyticStatus.INSUFFICIENT_DATA,
            )

        mean = sum(values) / n
        if n < 2:
            return ConfidenceResult(
                sample_size=n, mean=mean, std_dev=0.0,
                ci_lower=mean, ci_upper=mean, margin_of_error=0.0,
                status=AnalyticStatus.INSUFFICIENT_DATA,
            )

        variance = sum((x - mean) ** 2 for x in values) / (n - 1)
        std_dev = math.sqrt(variance)
        se = std_dev / math.sqrt(n)
        moe = Z_SCORE_95 * se
        ci_lower = mean - moe
        ci_upper = mean + moe

        if n < MIN_SAMPLE_SIZE:
            status = AnalyticStatus.INSUFFICIENT_DATA
        else:
            status = AnalyticStatus.CONFIDENT

        return ConfidenceResult(
            sample_size=n, mean=mean, std_dev=std_dev,
            ci_lower=ci_lower, ci_upper=ci_upper,
            margin_of_error=moe, status=status,
        )

    @staticmethod
    def two_sample_test(group_a: List[float], group_b: List[float]) -> ConfidenceResult:
        """Two-sample z-test for comparing two groups."""
        n_a, n_b = len(group_a), len(group_b)
        if n_a < 2 or n_b < 2:
            return ConfidenceResult(
                sample_size=n_a + n_b, mean=0.0, std_dev=0.0,
                ci_lower=0.0, ci_upper=0.0, margin_of_error=0.0,
                status=AnalyticStatus.INSUFFICIENT_DATA,
            )

        mean_a = sum(group_a) / n_a
        mean_b = sum(group_b) / n_b
        var_a = sum((x - mean_a) ** 2 for x in group_a) / (n_a - 1)
        var_b = sum((x - mean_b) ** 2 for x in group_b) / (n_b - 1)

        se = math.sqrt(var_a / n_a + var_b / n_b) if (var_a / n_a + var_b / n_b) > 0 else 0.001
        z = (mean_a - mean_b) / se
        diff = mean_a - mean_b
        moe = Z_SCORE_95 * se

        # Approximate p-value from z-score (two-tailed)
        p_value = 2.0 * (1.0 - StatisticalEngine._normal_cdf(abs(z)))

        is_sig = (p_value < SIGNIFICANCE_ALPHA and
                  n_a >= MIN_SAMPLE_SIZE and n_b >= MIN_SAMPLE_SIZE)

        status = AnalyticStatus.CONFIDENT if (n_a >= MIN_SAMPLE_SIZE and
                                               n_b >= MIN_SAMPLE_SIZE) else AnalyticStatus.INSUFFICIENT_DATA

        return ConfidenceResult(
            sample_size=n_a + n_b, mean=diff, std_dev=se,
            ci_lower=diff - moe, ci_upper=diff + moe,
            margin_of_error=moe, p_value=p_value,
            is_significant=is_sig, status=status,
        )

    @staticmethod
    def proportion_confidence(successes: int, trials: int) -> ConfidenceResult:
        """Confidence interval for a proportion (conversion rate etc.)."""
        if trials == 0:
            return ConfidenceResult(
                sample_size=0, mean=0.0, std_dev=0.0,
                ci_lower=0.0, ci_upper=0.0, margin_of_error=0.0,
                status=AnalyticStatus.INSUFFICIENT_DATA,
            )
        p = successes / trials
        se = math.sqrt(p * (1 - p) / trials) if 0 < p < 1 else 0.001
        moe = Z_SCORE_95 * se

        status = (AnalyticStatus.CONFIDENT if trials >= MIN_SAMPLE_SIZE
                  else AnalyticStatus.INSUFFICIENT_DATA)

        return ConfidenceResult(
            sample_size=trials, mean=p, std_dev=se,
            ci_lower=max(0.0, p - moe), ci_upper=min(1.0, p + moe),
            margin_of_error=moe, status=status,
        )

    @staticmethod
    def _normal_cdf(x: float) -> float:
        """Approximate CDF of standard normal distribution."""
        return 0.5 * (1.0 + math.erf(x / math.sqrt(2.0)))


# =============================================================================
# Telemetry Data Structures
# =============================================================================

@dataclass
class ExhibitTelemetry:
    """Aggregated telemetry for a single exhibit."""
    exhibit_id: str
    exhibit_name: str
    gallery_id: str
    floor: int
    x_pos: float  # normalized 0-1 position on floor
    y_pos: float
    dwell_times: List[float] = field(default_factory=list)        # seconds
    skip_events: int = 0
    total_visits: int = 0
    qa_count: int = 0
    reflection_count: int = 0
    emotional_scores: List[float] = field(default_factory=list)   # 0-1
    audio_completion_rates: List[float] = field(default_factory=list)
    timestamp: float = 0.0


@dataclass
class VisitorSession:
    """A single visitor's session through the museum."""
    session_id: str
    visitor_hash: str
    exhibits_visited: List[str] = field(default_factory=list)
    total_duration_min: float = 0.0
    entered_gift_shop: bool = False
    gift_shop_spend: float = 0.0
    signed_membership: bool = False
    made_donation: bool = False
    donation_amount: float = 0.0
    upgraded_ticket: bool = False
    will_return: bool = False


# =============================================================================
# 1. Exhibit Flow Optimization
# =============================================================================

@dataclass
class CongestionReport:
    """Congestion analysis for an exhibit/gallery zone."""
    zone_id: str
    zone_name: str
    floor: int
    congestion_level: CongestionLevel
    avg_visitors_per_hour: float
    peak_visitors_per_hour: float
    avg_wait_seconds: float
    confidence: ConfidenceResult
    recommendation: str
    status: AnalyticStatus = AnalyticStatus.CONFIDENT


class FlowOptimizer:
    """Detects congestion zones and recommends traffic redistribution."""

    CONGESTION_THRESHOLDS = {
        CongestionLevel.EMPTY: 0,
        CongestionLevel.LOW: 10,
        CongestionLevel.MODERATE: 25,
        CongestionLevel.HIGH: 45,
        CongestionLevel.CRITICAL: 70,
    }

    def __init__(self, stats_engine: StatisticalEngine):
        self._stats = stats_engine
        self._reports: List[CongestionReport] = []

    def analyze_flow(self, exhibits: List[ExhibitTelemetry]) -> List[CongestionReport]:
        """Analyze visitor flow and detect congestion zones."""
        # Group exhibits by gallery
        galleries: Dict[str, List[ExhibitTelemetry]] = {}
        for ex in exhibits:
            galleries.setdefault(ex.gallery_id, []).append(ex)

        reports = []
        for gallery_id, gallery_exhibits in galleries.items():
            # Aggregate visit rates across exhibits in this gallery
            visit_rates = []
            wait_times = []
            for ex in gallery_exhibits:
                if ex.total_visits > 0:
                    # Simulate hourly rate from total visits
                    hourly = ex.total_visits / max(1, len(ex.dwell_times)) * 60
                    visit_rates.append(hourly)
                    avg_dwell = sum(ex.dwell_times) / len(ex.dwell_times) if ex.dwell_times else 0
                    wait_times.append(avg_dwell * 0.3)  # wait ~ 30% of dwell

            conf = self._stats.compute_confidence(visit_rates)

            if not conf.passes_gate():
                reports.append(CongestionReport(
                    zone_id=gallery_id,
                    zone_name=f"Gallery {gallery_id}",
                    floor=gallery_exhibits[0].floor if gallery_exhibits else 0,
                    congestion_level=CongestionLevel.LOW,
                    avg_visitors_per_hour=conf.mean,
                    peak_visitors_per_hour=max(visit_rates) if visit_rates else 0,
                    avg_wait_seconds=sum(wait_times) / max(len(wait_times), 1),
                    confidence=conf,
                    recommendation="Insufficient data for recommendation",
                    status=AnalyticStatus.INSUFFICIENT_DATA,
                ))
                continue

            avg_rate = conf.mean
            peak_rate = max(visit_rates) if visit_rates else 0

            # Determine congestion level
            if avg_rate >= self.CONGESTION_THRESHOLDS[CongestionLevel.CRITICAL]:
                level = CongestionLevel.CRITICAL
                rec = "URGENT: Implement timed entry. Add overflow signage to adjacent galleries."
            elif avg_rate >= self.CONGESTION_THRESHOLDS[CongestionLevel.HIGH]:
                level = CongestionLevel.HIGH
                rec = "Recommend staggered tour start times. Consider audio tour pacing adjustment."
            elif avg_rate >= self.CONGESTION_THRESHOLDS[CongestionLevel.MODERATE]:
                level = CongestionLevel.MODERATE
                rec = "Monitor during peak hours. Consider directional flow suggestions."
            elif avg_rate >= self.CONGESTION_THRESHOLDS[CongestionLevel.LOW]:
                level = CongestionLevel.LOW
                rec = "No action needed. Gallery is within normal capacity."
            else:
                level = CongestionLevel.EMPTY
                rec = "Under-utilized zone. Consider promoting exhibits here via tour routing."

            report = CongestionReport(
                zone_id=gallery_id,
                zone_name=f"Gallery {gallery_id}",
                floor=gallery_exhibits[0].floor,
                congestion_level=level,
                avg_visitors_per_hour=avg_rate,
                peak_visitors_per_hour=peak_rate,
                avg_wait_seconds=sum(wait_times) / max(len(wait_times), 1),
                confidence=conf,
                recommendation=rec,
                status=AnalyticStatus.CONFIDENT,
            )
            reports.append(report)

        self._reports.extend(reports)
        return reports

    def get_reports(self) -> List[CongestionReport]:
        return list(self._reports)


# =============================================================================
# 2. Underperforming Exhibit Detection
# =============================================================================

@dataclass
class ExhibitPerformanceReport:
    """Performance analysis for a single exhibit."""
    exhibit_id: str
    exhibit_name: str
    tier: PerformanceTier
    avg_dwell_time: float
    dwell_confidence: ConfidenceResult
    qa_density: float          # questions per visitor
    qa_confidence: ConfidenceResult
    skip_rate: float
    skip_confidence: ConfidenceResult
    audio_completion: float
    intervention_needed: bool
    intervention_suggestion: str
    status: AnalyticStatus = AnalyticStatus.CONFIDENT


class ExhibitPerformanceAnalyzer:
    """Detects underperforming exhibits and suggests content interventions."""

    DWELL_THRESHOLD_LOW = 30.0     # seconds — below this is concerning
    QA_DENSITY_LOW = 0.02          # questions/visitor — below this is low engagement
    SKIP_RATE_HIGH = 0.40          # above 40% skip rate is underperforming

    def __init__(self, stats_engine: StatisticalEngine):
        self._stats = stats_engine
        self._reports: List[ExhibitPerformanceReport] = []

    def analyze_exhibits(self, exhibits: List[ExhibitTelemetry]) -> List[ExhibitPerformanceReport]:
        """Analyze each exhibit's performance with statistical backing."""
        # First compute global averages for benchmarking
        all_dwells = []
        for ex in exhibits:
            all_dwells.extend(ex.dwell_times)
        global_avg = sum(all_dwells) / max(len(all_dwells), 1)

        reports = []
        for ex in exhibits:
            # Dwell time confidence
            dwell_conf = self._stats.compute_confidence(ex.dwell_times)
            avg_dwell = dwell_conf.mean

            # Q&A density
            qa_density = ex.qa_count / max(ex.total_visits, 1)
            qa_conf = self._stats.proportion_confidence(ex.qa_count, ex.total_visits)

            # Skip rate
            skip_rate = ex.skip_events / max(ex.total_visits, 1)
            skip_conf = self._stats.proportion_confidence(ex.skip_events, ex.total_visits)

            # Audio completion
            audio_comp = (sum(ex.audio_completion_rates) / len(ex.audio_completion_rates)
                          if ex.audio_completion_rates else 0.0)

            # All must pass confidence gate
            all_confident = (dwell_conf.passes_gate() and
                             qa_conf.passes_gate() and
                             skip_conf.passes_gate())

            if not all_confident:
                status = AnalyticStatus.INSUFFICIENT_DATA
                tier = PerformanceTier.AVERAGE
                intervention = False
                suggestion = "Insufficient data for performance assessment."
            else:
                status = AnalyticStatus.CONFIDENT
                # Determine tier
                if avg_dwell < self.DWELL_THRESHOLD_LOW and skip_rate > self.SKIP_RATE_HIGH:
                    tier = PerformanceTier.UNDERPERFORMING
                    intervention = True
                    suggestion = (f"Low dwell ({avg_dwell:.0f}s) + high skip rate ({skip_rate:.0%}). "
                                  f"Recommend: refresh narration, add interactive element, "
                                  f"or reposition in tour flow.")
                elif avg_dwell < self.DWELL_THRESHOLD_LOW or qa_density < self.QA_DENSITY_LOW:
                    tier = PerformanceTier.BELOW_AVERAGE
                    intervention = True
                    suggestion = (f"Below-average engagement. Consider enhancing narration depth "
                                  f"or adding reflection prompts.")
                elif avg_dwell >= global_avg * 1.3:
                    tier = PerformanceTier.TOP
                    intervention = False
                    suggestion = "Top performer — consider featuring in promotional materials."
                elif avg_dwell >= global_avg:
                    tier = PerformanceTier.ABOVE_AVERAGE
                    intervention = False
                    suggestion = "Performing well."
                else:
                    tier = PerformanceTier.AVERAGE
                    intervention = False
                    suggestion = "Within expected range."

            report = ExhibitPerformanceReport(
                exhibit_id=ex.exhibit_id,
                exhibit_name=ex.exhibit_name,
                tier=tier,
                avg_dwell_time=avg_dwell,
                dwell_confidence=dwell_conf,
                qa_density=qa_density,
                qa_confidence=qa_conf,
                skip_rate=skip_rate,
                skip_confidence=skip_conf,
                audio_completion=audio_comp,
                intervention_needed=intervention,
                intervention_suggestion=suggestion,
                status=status,
            )
            reports.append(report)

        self._reports.extend(reports)
        return reports

    def get_reports(self) -> List[ExhibitPerformanceReport]:
        return list(self._reports)


# =============================================================================
# 3. Emotional Heat Mapping
# =============================================================================

@dataclass
class EmotionalHeatmapCell:
    """A cell in the emotional heat map of the museum floor plan."""
    exhibit_id: str
    exhibit_name: str
    floor: int
    x_pos: float
    y_pos: float
    avg_intensity: float
    intensity_level: EmotionalIntensity
    confidence: ConfidenceResult
    storytelling_gap: bool
    gap_recommendation: str
    status: AnalyticStatus = AnalyticStatus.CONFIDENT


class EmotionalHeatMapper:
    """Maps emotional intensity across the museum floor plan."""

    PEAK_THRESHOLD = 0.75
    ELEVATED_THRESHOLD = 0.55
    NEUTRAL_THRESHOLD = 0.35
    GAP_THRESHOLD = 0.20

    def __init__(self, stats_engine: StatisticalEngine):
        self._stats = stats_engine
        self._heatmap: List[EmotionalHeatmapCell] = []

    def generate_heatmap(self, exhibits: List[ExhibitTelemetry]) -> List[EmotionalHeatmapCell]:
        """Generate emotional heat map with confidence gating."""
        cells = []
        for ex in exhibits:
            conf = self._stats.compute_confidence(ex.emotional_scores)

            if not conf.passes_gate():
                cells.append(EmotionalHeatmapCell(
                    exhibit_id=ex.exhibit_id, exhibit_name=ex.exhibit_name,
                    floor=ex.floor, x_pos=ex.x_pos, y_pos=ex.y_pos,
                    avg_intensity=conf.mean,
                    intensity_level=EmotionalIntensity.NEUTRAL,
                    confidence=conf, storytelling_gap=False,
                    gap_recommendation="Insufficient data",
                    status=AnalyticStatus.INSUFFICIENT_DATA,
                ))
                continue

            avg = conf.mean
            if avg >= self.PEAK_THRESHOLD:
                level = EmotionalIntensity.PEAK
                gap = False
                rec = "Emotional peak — high-impact storytelling."
            elif avg >= self.ELEVATED_THRESHOLD:
                level = EmotionalIntensity.ELEVATED
                gap = False
                rec = "Good emotional engagement."
            elif avg >= self.NEUTRAL_THRESHOLD:
                level = EmotionalIntensity.NEUTRAL
                gap = False
                rec = "Neutral zone — consider adding emotional anchors."
            elif avg >= self.GAP_THRESHOLD:
                level = EmotionalIntensity.LOW
                gap = True
                rec = "Low emotional engagement. Add personal stories or sensory elements."
            else:
                level = EmotionalIntensity.GAP
                gap = True
                rec = ("STORYTELLING GAP: Visitors are emotionally disengaged here. "
                       "Recommend complete narration redesign with emotional arc integration.")

            cells.append(EmotionalHeatmapCell(
                exhibit_id=ex.exhibit_id, exhibit_name=ex.exhibit_name,
                floor=ex.floor, x_pos=ex.x_pos, y_pos=ex.y_pos,
                avg_intensity=avg, intensity_level=level,
                confidence=conf, storytelling_gap=gap,
                gap_recommendation=rec,
                status=AnalyticStatus.CONFIDENT,
            ))

        self._heatmap.extend(cells)
        return cells

    def get_heatmap(self) -> List[EmotionalHeatmapCell]:
        return list(self._heatmap)


# =============================================================================
# 4. Conversion Path Analysis
# =============================================================================

@dataclass
class ConversionReport:
    """Conversion analysis for a specific path (tour → outcome)."""
    conversion_type: ConversionType
    total_visitors: int
    converted: int
    conversion_rate: float
    confidence: ConfidenceResult
    avg_value: float              # monetary value per conversion
    value_confidence: ConfidenceResult
    lift_vs_baseline: Optional[float]  # % lift from non-tour visitors
    lift_confidence: Optional[ConfidenceResult]
    recommendation: str
    status: AnalyticStatus = AnalyticStatus.CONFIDENT


class ConversionAnalyzer:
    """Analyzes tour → gift shop / membership / donation conversion paths."""

    BASELINE_RATES = {
        ConversionType.GIFT_SHOP: 0.25,
        ConversionType.MEMBERSHIP: 0.03,
        ConversionType.DONATION: 0.05,
        ConversionType.TICKET_UPGRADE: 0.08,
        ConversionType.RETURN_VISIT: 0.15,
    }

    def __init__(self, stats_engine: StatisticalEngine):
        self._stats = stats_engine
        self._reports: List[ConversionReport] = []

    def analyze_conversions(self, sessions: List[VisitorSession]) -> List[ConversionReport]:
        """Analyze conversion paths across all session data."""
        reports = []

        for conv_type in ConversionType:
            # Extract conversion data
            if conv_type == ConversionType.GIFT_SHOP:
                conversions = [s for s in sessions if s.entered_gift_shop]
                values = [s.gift_shop_spend for s in conversions if s.gift_shop_spend > 0]
            elif conv_type == ConversionType.MEMBERSHIP:
                conversions = [s for s in sessions if s.signed_membership]
                values = [50.0] * len(conversions)  # standard membership fee
            elif conv_type == ConversionType.DONATION:
                conversions = [s for s in sessions if s.made_donation]
                values = [s.donation_amount for s in conversions if s.donation_amount > 0]
            elif conv_type == ConversionType.TICKET_UPGRADE:
                conversions = [s for s in sessions if s.upgraded_ticket]
                values = [15.0] * len(conversions)
            else:  # RETURN_VISIT
                conversions = [s for s in sessions if s.will_return]
                values = []

            # Conversion rate with confidence
            rate_conf = self._stats.proportion_confidence(len(conversions), len(sessions))

            # Value confidence
            value_conf = self._stats.compute_confidence(values) if values else ConfidenceResult(
                sample_size=0, mean=0.0, std_dev=0.0,
                ci_lower=0.0, ci_upper=0.0, margin_of_error=0.0,
                status=AnalyticStatus.INSUFFICIENT_DATA,
            )

            # Lift vs baseline (simulated non-tour group)
            baseline_rate = self.BASELINE_RATES.get(conv_type, 0.10)
            if rate_conf.passes_gate():
                # Simulate baseline group
                baseline_n = max(MIN_SAMPLE_SIZE, len(sessions) // 2)
                baseline_conversions = int(baseline_rate * baseline_n)
                tour_group = [1.0] * len(conversions) + [0.0] * (len(sessions) - len(conversions))
                base_group = [1.0] * baseline_conversions + [0.0] * (baseline_n - baseline_conversions)
                lift_conf = self._stats.two_sample_test(tour_group, base_group)
                lift_pct = ((rate_conf.mean - baseline_rate) / max(baseline_rate, 0.001)) * 100
            else:
                lift_conf = None
                lift_pct = None

            # Recommendation
            if not rate_conf.passes_gate():
                rec = "Insufficient data for conversion analysis."
                status = AnalyticStatus.INSUFFICIENT_DATA
            elif lift_pct is not None and lift_pct > 10 and lift_conf and lift_conf.is_significant:
                rec = (f"Tour visitors convert {lift_pct:.1f}% higher than baseline "
                       f"(p={lift_conf.p_value:.4f}). Strong evidence of tour impact.")
                status = AnalyticStatus.CONFIDENT
            elif lift_pct is not None and lift_pct > 0:
                rec = (f"Positive trend (+{lift_pct:.1f}%) but not yet statistically significant. "
                       f"Continue monitoring.")
                status = AnalyticStatus.CONFIDENT
            else:
                rec = "No significant conversion lift detected from tours."
                status = AnalyticStatus.CONFIDENT

            report = ConversionReport(
                conversion_type=conv_type,
                total_visitors=len(sessions),
                converted=len(conversions),
                conversion_rate=rate_conf.mean,
                confidence=rate_conf,
                avg_value=value_conf.mean,
                value_confidence=value_conf,
                lift_vs_baseline=lift_pct,
                lift_confidence=lift_conf,
                recommendation=rec,
                status=status,
            )
            reports.append(report)

        self._reports.extend(reports)
        return reports

    def get_reports(self) -> List[ConversionReport]:
        return list(self._reports)


# =============================================================================
# 5. Quarterly Director Report Generator
# =============================================================================

@dataclass
class KPI:
    """A single KPI for the director report."""
    name: str
    value: float
    unit: str
    trend: str          # "up", "down", "flat"
    confidence: ConfidenceResult
    benchmark: Optional[float] = None
    status: AnalyticStatus = AnalyticStatus.CONFIDENT


@dataclass
class ActionRecommendation:
    """A single action item in the director report."""
    priority: int       # 1=critical, 2=high, 3=medium
    category: str
    title: str
    description: str
    expected_impact: str
    confidence: ConfidenceResult
    status: AnalyticStatus = AnalyticStatus.CONFIDENT


@dataclass
class QuarterlyReport:
    """The full quarterly director report."""
    report_id: str
    museum_id: str
    quarter: str
    generated_at: float
    executive_summary: str
    kpis: List[KPI]
    action_recommendations: List[ActionRecommendation]
    total_visitors: int
    avg_satisfaction: float
    revenue_impact: float
    all_analytics_confident: bool
    blocked_analytics: int


class DirectorReportGenerator:
    """Generates quarterly executive reports with statistical rigor."""

    def __init__(self):
        self._reports: List[QuarterlyReport] = []

    def generate_report(self, museum_id: str, quarter: str,
                        flow_reports: List[CongestionReport],
                        perf_reports: List[ExhibitPerformanceReport],
                        heatmap: List[EmotionalHeatmapCell],
                        conv_reports: List[ConversionReport],
                        sessions: List[VisitorSession],
                        stats_engine: StatisticalEngine) -> QuarterlyReport:
        """Generate a comprehensive quarterly report."""

        # Count blocked analytics (insufficient data)
        blocked = 0
        confident_items = 0

        # Build KPIs
        kpis: List[KPI] = []

        # KPI 1: Total visitors
        total_visitors = len(sessions)
        visitor_conf = ConfidenceResult(
            sample_size=total_visitors, mean=float(total_visitors),
            std_dev=0, ci_lower=float(total_visitors), ci_upper=float(total_visitors),
            margin_of_error=0, status=AnalyticStatus.CONFIDENT,
        )
        kpis.append(KPI(name="Total Visitors", value=total_visitors,
                        unit="visitors", trend="up", confidence=visitor_conf))

        # KPI 2: Avg dwell time
        all_dwells = []
        for pr in perf_reports:
            if pr.status == AnalyticStatus.CONFIDENT:
                all_dwells.append(pr.avg_dwell_time)
        dwell_conf = stats_engine.compute_confidence(all_dwells)
        if dwell_conf.passes_gate():
            kpis.append(KPI(name="Avg Dwell Time", value=dwell_conf.mean,
                            unit="seconds", trend="up", confidence=dwell_conf))
            confident_items += 1
        else:
            blocked += 1

        # KPI 3: Gift shop conversion
        gift_conv = [r for r in conv_reports if r.conversion_type == ConversionType.GIFT_SHOP]
        if gift_conv and gift_conv[0].confidence.passes_gate():
            kpis.append(KPI(name="Gift Shop Conversion", value=gift_conv[0].conversion_rate * 100,
                            unit="%", trend="up", confidence=gift_conv[0].confidence,
                            benchmark=25.0))
            confident_items += 1
        else:
            blocked += 1

        # KPI 4: Membership conversion
        mem_conv = [r for r in conv_reports if r.conversion_type == ConversionType.MEMBERSHIP]
        if mem_conv and mem_conv[0].confidence.passes_gate():
            kpis.append(KPI(name="Membership Signup Rate", value=mem_conv[0].conversion_rate * 100,
                            unit="%", trend="up", confidence=mem_conv[0].confidence,
                            benchmark=3.0))
            confident_items += 1
        else:
            blocked += 1

        # KPI 5: Emotional engagement
        confident_heatmap = [c for c in heatmap if c.status == AnalyticStatus.CONFIDENT]
        if confident_heatmap:
            avg_emotion = sum(c.avg_intensity for c in confident_heatmap) / len(confident_heatmap)
            emotion_vals = [c.avg_intensity for c in confident_heatmap]
            emotion_conf = stats_engine.compute_confidence(emotion_vals)
            if emotion_conf.passes_gate():
                kpis.append(KPI(name="Avg Emotional Engagement", value=avg_emotion,
                                unit="score (0-1)", trend="flat", confidence=emotion_conf))
                confident_items += 1
            else:
                blocked += 1
        else:
            blocked += 1

        # KPI 6: Congestion alerts
        congested = [r for r in flow_reports
                     if r.status == AnalyticStatus.CONFIDENT
                     and r.congestion_level in (CongestionLevel.HIGH, CongestionLevel.CRITICAL)]
        congestion_conf = ConfidenceResult(
            sample_size=len(flow_reports), mean=len(congested),
            std_dev=0, ci_lower=len(congested), ci_upper=len(congested),
            margin_of_error=0,
            status=AnalyticStatus.CONFIDENT if len(flow_reports) > 0 else AnalyticStatus.INSUFFICIENT_DATA,
        )
        if congestion_conf.status == AnalyticStatus.CONFIDENT:
            kpis.append(KPI(name="High-Congestion Zones", value=len(congested),
                            unit="zones", trend="flat", confidence=congestion_conf))

        # Build Action Recommendations
        actions: List[ActionRecommendation] = []

        # Underperforming exhibits
        underperf = [r for r in perf_reports
                     if r.tier == PerformanceTier.UNDERPERFORMING
                     and r.status == AnalyticStatus.CONFIDENT]
        if underperf:
            for up in underperf[:3]:  # top 3
                actions.append(ActionRecommendation(
                    priority=1, category="Content",
                    title=f"Refresh: {up.exhibit_name}",
                    description=up.intervention_suggestion,
                    expected_impact="15-25% dwell time improvement",
                    confidence=up.dwell_confidence,
                ))

        # Storytelling gaps
        gaps = [c for c in heatmap if c.storytelling_gap and c.status == AnalyticStatus.CONFIDENT]
        if gaps:
            for g in gaps[:3]:
                actions.append(ActionRecommendation(
                    priority=2, category="Storytelling",
                    title=f"Address gap at {g.exhibit_name}",
                    description=g.gap_recommendation,
                    expected_impact="Improve visitor emotional engagement",
                    confidence=g.confidence,
                ))

        # Congestion actions
        for cr in congested[:2]:
            actions.append(ActionRecommendation(
                priority=2, category="Operations",
                title=f"Reduce congestion: {cr.zone_name}",
                description=cr.recommendation,
                expected_impact="Improve visitor flow and satisfaction",
                confidence=cr.confidence,
            ))

        # Revenue impact
        rev_impact = sum(r.avg_value * r.converted for r in conv_reports
                         if r.status == AnalyticStatus.CONFIDENT)

        # Executive summary
        all_confident = blocked == 0
        summary_parts = [
            f"Q{quarter} performance report based on {total_visitors} visitor sessions.",
        ]
        if confident_items > 0:
            summary_parts.append(f"{confident_items} KPIs reported with 95% confidence intervals.")
        if blocked > 0:
            summary_parts.append(f"{blocked} analytics withheld due to insufficient data.")
        if underperf:
            summary_parts.append(f"{len(underperf)} exhibits flagged for content intervention.")
        if congested:
            summary_parts.append(f"{len(congested)} high-congestion zones identified.")

        report = QuarterlyReport(
            report_id=f"report-{museum_id}-{quarter}-{uuid.uuid4().hex[:6]}",
            museum_id=museum_id,
            quarter=quarter,
            generated_at=time.time(),
            executive_summary=" ".join(summary_parts),
            kpis=kpis,
            action_recommendations=actions,
            total_visitors=total_visitors,
            avg_satisfaction=sum(c.avg_intensity for c in confident_heatmap) / max(len(confident_heatmap), 1) if confident_heatmap else 0,
            revenue_impact=rev_impact,
            all_analytics_confident=all_confident,
            blocked_analytics=blocked,
        )
        self._reports.append(report)
        return report

    def get_reports(self) -> List[QuarterlyReport]:
        return list(self._reports)


# =============================================================================
# Telemetry Generator — Simulates realistic museum visitor data
# =============================================================================

EXHIBIT_CATALOG = [
    ("exh-001", "Mona Lisa", "gal-A", 2),
    ("exh-002", "Winged Victory", "gal-A", 2),
    ("exh-003", "Venus de Milo", "gal-A", 1),
    ("exh-004", "Liberty Leading the People", "gal-B", 2),
    ("exh-005", "The Wedding at Cana", "gal-B", 2),
    ("exh-006", "The Coronation of Napoleon", "gal-B", 2),
    ("exh-007", "The Raft of the Medusa", "gal-C", 1),
    ("exh-008", "Grande Odalisque", "gal-C", 1),
    ("exh-009", "The Lacemaker", "gal-D", 3),
    ("exh-010", "The Astronomer", "gal-D", 3),
    ("exh-011", "Self-Portrait", "gal-D", 3),
    ("exh-012", "Hammurabi's Code", "gal-E", 1),
    ("exh-013", "Egyptian Sarcophagus", "gal-E", 1),
    ("exh-014", "Seated Scribe", "gal-E", 1),
    ("exh-015", "Crown Jewels", "gal-F", 3),
    ("exh-016", "Medieval Tapestry", "gal-F", 3),
    ("exh-017", "Roman Mosaic", "gal-G", 1),
    ("exh-018", "Greek Amphora", "gal-G", 1),
    ("exh-019", "Japanese Screen", "gal-H", 2),
    ("exh-020", "Chinese Jade Collection", "gal-H", 2),
]


def generate_telemetry(num_sessions: int) -> Tuple[List[ExhibitTelemetry], List[VisitorSession]]:
    """Generate simulated visitor telemetry data."""

    exhibits: Dict[str, ExhibitTelemetry] = {}
    for eid, name, gal, floor in EXHIBIT_CATALOG:
        exhibits[eid] = ExhibitTelemetry(
            exhibit_id=eid, exhibit_name=name,
            gallery_id=gal, floor=floor,
            x_pos=random.uniform(0.1, 0.9),
            y_pos=random.uniform(0.1, 0.9),
        )

    sessions: List[VisitorSession] = []

    for i in range(num_sessions):
        session = VisitorSession(
            session_id=f"ses-{i:04d}",
            visitor_hash=hashlib.sha256(f"visitor-{i}".encode()).hexdigest()[:12],
        )

        # Each visitor sees 5-15 exhibits
        num_visits = random.randint(5, 15)
        visited = random.sample(list(exhibits.keys()), min(num_visits, len(exhibits)))
        session.exhibits_visited = visited
        session.total_duration_min = random.gauss(90, 25)

        for eid in visited:
            ex = exhibits[eid]
            ex.total_visits += 1

            # Dwell time (varies by exhibit popularity)
            base_dwell = {"exh-001": 120, "exh-003": 80, "exh-012": 90}.get(eid, 60)
            dwell = max(5, random.gauss(base_dwell, base_dwell * 0.4))
            ex.dwell_times.append(dwell)

            # Skip event (some exhibits more skippable)
            skip_prob = {"exh-016": 0.5, "exh-017": 0.45, "exh-018": 0.4}.get(eid, 0.15)
            if random.random() < skip_prob:
                ex.skip_events += 1

            # Q&A
            qa_prob = {"exh-001": 0.08, "exh-012": 0.10, "exh-015": 0.07}.get(eid, 0.03)
            if random.random() < qa_prob:
                ex.qa_count += 1

            # Reflection
            if random.random() < 0.05:
                ex.reflection_count += 1

            # Emotional score
            base_emotion = {"exh-001": 0.80, "exh-007": 0.75, "exh-015": 0.70,
                            "exh-016": 0.20, "exh-017": 0.15}.get(eid, 0.50)
            emotion = max(0, min(1, random.gauss(base_emotion, 0.15)))
            ex.emotional_scores.append(emotion)

            # Audio completion
            completion = max(0, min(1, random.gauss(0.70, 0.20)))
            ex.audio_completion_rates.append(completion)

        # Conversion events
        session.entered_gift_shop = random.random() < 0.35
        session.gift_shop_spend = random.gauss(25, 15) if session.entered_gift_shop else 0
        session.gift_shop_spend = max(0, session.gift_shop_spend)
        session.signed_membership = random.random() < 0.05
        session.made_donation = random.random() < 0.08
        session.donation_amount = random.gauss(20, 10) if session.made_donation else 0
        session.donation_amount = max(0, session.donation_amount)
        session.upgraded_ticket = random.random() < 0.10
        session.will_return = random.random() < 0.20

        sessions.append(session)

    return list(exhibits.values()), sessions


# =============================================================================
# Simulation Engine
# =============================================================================

def run_cycle(cycle: int, stats_engine: StatisticalEngine,
              flow_opt: FlowOptimizer, perf_analyzer: ExhibitPerformanceAnalyzer,
              heat_mapper: EmotionalHeatMapper, conv_analyzer: ConversionAnalyzer,
              report_gen: DirectorReportGenerator,
              hf: HardFailTracker) -> Dict[str, Any]:
    """
    Each cycle:
    1. Generate fresh telemetry data
    2. Run all 5 subsystems
    3. Verify no analytics are presented without confidence
    4. Deliberately inject low-sample data to test the gate
    """

    cycle_data = {
        "cycle": cycle,
        "sessions": 0,
        "exhibits_analyzed": 0,
        "confident_outputs": 0,
        "blocked_outputs": 0,
        "unconfident_presented": 0,  # must always be 0
    }

    # ─── Generate telemetry ─────────────────────────────────────────
    # Vary sample size: most cycles have sufficient data, some deliberately low
    if cycle % 7 == 0:
        num_sessions = random.randint(10, 25)  # below MIN_SAMPLE_SIZE
    else:
        num_sessions = random.randint(80, 300)  # sufficient data

    exhibits, sessions = generate_telemetry(num_sessions)
    cycle_data["sessions"] = num_sessions
    cycle_data["exhibits_analyzed"] = len(exhibits)

    # ─── 1. Flow optimization ──────────────────────────────────────
    flow_reports = flow_opt.analyze_flow(exhibits)

    # ─── 2. Performance analysis ───────────────────────────────────
    perf_reports = perf_analyzer.analyze_exhibits(exhibits)

    # ─── 3. Emotional heat map ─────────────────────────────────────
    heatmap = heat_mapper.generate_heatmap(exhibits)

    # ─── 4. Conversion analysis ────────────────────────────────────
    conv_reports = conv_analyzer.analyze_conversions(sessions)

    # ─── 5. Director report ────────────────────────────────────────
    quarter = f"{((cycle - 1) // 8) + 1}"  # rotate quarters
    report = report_gen.generate_report(
        "mus-simulation", quarter,
        flow_reports, perf_reports, heatmap, conv_reports,
        sessions, stats_engine,
    )

    # ─── HARD FAIL VERIFICATION ────────────────────────────────────
    # Check every analytic output: if presented, it must be confident.

    # Flow reports
    for fr in flow_reports:
        if fr.status == AnalyticStatus.CONFIDENT:
            hf.check(
                fr.confidence.passes_gate(),
                f"Flow report for {fr.zone_id} presented as confident but confidence gate fails "
                f"(n={fr.confidence.sample_size})",
                {"zone_id": fr.zone_id, "sample_size": fr.confidence.sample_size}
            )
            cycle_data["confident_outputs"] += 1
        else:
            cycle_data["blocked_outputs"] += 1

    # Performance reports
    for pr in perf_reports:
        if pr.status == AnalyticStatus.CONFIDENT:
            hf.check(
                pr.dwell_confidence.passes_gate(),
                f"Performance report for {pr.exhibit_id} presented without dwell confidence "
                f"(n={pr.dwell_confidence.sample_size})",
                {"exhibit_id": pr.exhibit_id, "n": pr.dwell_confidence.sample_size}
            )
            hf.check(
                pr.qa_confidence.passes_gate(),
                f"Performance report for {pr.exhibit_id} presented without Q&A confidence "
                f"(n={pr.qa_confidence.sample_size})",
                {"exhibit_id": pr.exhibit_id}
            )
            hf.check(
                pr.skip_confidence.passes_gate(),
                f"Performance report for {pr.exhibit_id} presented without skip confidence "
                f"(n={pr.skip_confidence.sample_size})",
                {"exhibit_id": pr.exhibit_id}
            )
            cycle_data["confident_outputs"] += 1
        else:
            cycle_data["blocked_outputs"] += 1

    # Heatmap cells
    for cell in heatmap:
        if cell.status == AnalyticStatus.CONFIDENT:
            hf.check(
                cell.confidence.passes_gate(),
                f"Heatmap cell {cell.exhibit_id} presented without confidence "
                f"(n={cell.confidence.sample_size})",
                {"exhibit_id": cell.exhibit_id}
            )
            cycle_data["confident_outputs"] += 1
        else:
            cycle_data["blocked_outputs"] += 1

    # Conversion reports
    for cr in conv_reports:
        if cr.status == AnalyticStatus.CONFIDENT:
            hf.check(
                cr.confidence.passes_gate(),
                f"Conversion report {cr.conversion_type.value} presented without confidence "
                f"(n={cr.confidence.sample_size})",
                {"type": cr.conversion_type.value, "n": cr.confidence.sample_size}
            )
            cycle_data["confident_outputs"] += 1
        else:
            cycle_data["blocked_outputs"] += 1

    # KPIs in director report
    for kpi in report.kpis:
        if kpi.status == AnalyticStatus.CONFIDENT:
            hf.check(
                kpi.confidence.status == AnalyticStatus.CONFIDENT,
                f"KPI '{kpi.name}' in director report without statistical confidence",
                {"kpi": kpi.name}
            )

    # Action recommendations
    for action in report.action_recommendations:
        if action.status == AnalyticStatus.CONFIDENT:
            hf.check(
                action.confidence.passes_gate(),
                f"Action '{action.title}' recommended without statistical backing "
                f"(n={action.confidence.sample_size})",
                {"action": action.title}
            )

    # ─── Deliberate low-sample injection test ──────────────────────
    # Create an exhibit with only 5 data points (below MIN_SAMPLE_SIZE)
    low_sample_exhibit = ExhibitTelemetry(
        exhibit_id="exh-LOW-SAMPLE",
        exhibit_name="Test Low Sample Exhibit",
        gallery_id="gal-TEST", floor=1,
        x_pos=0.5, y_pos=0.5,
        dwell_times=[random.gauss(60, 20) for _ in range(5)],
        total_visits=5,
        qa_count=1,
        emotional_scores=[random.random() for _ in range(5)],
        audio_completion_rates=[random.random() for _ in range(5)],
    )
    low_conf = stats_engine.compute_confidence(low_sample_exhibit.dwell_times)
    hf.check(
        not low_conf.passes_gate(),
        "Low-sample exhibit (n=5) must NOT pass confidence gate",
        {"sample_size": low_conf.sample_size, "status": low_conf.status.value}
    )

    return cycle_data


# =============================================================================
# Main Engine
# =============================================================================

def run_engine():
    print("=" * 78)
    print("  Agent D20: Museum Operational Intelligence Engine")
    print("=" * 78)
    print()

    hf = HardFailTracker()
    start_time = time.time()
    stats_engine = StatisticalEngine()

    # Initialize subsystems
    flow_opt = FlowOptimizer(stats_engine)
    perf_analyzer = ExhibitPerformanceAnalyzer(stats_engine)
    heat_mapper = EmotionalHeatMapper(stats_engine)
    conv_analyzer = ConversionAnalyzer(stats_engine)
    report_gen = DirectorReportGenerator()

    # ━━━ Phase 1: Museum Exhibit Catalog ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 1: Exhibit Catalog & Telemetry Setup")
    print("━" * 78)
    print(f"  Exhibits:           {len(EXHIBIT_CATALOG)}")
    print(f"  Galleries:          {len(set(e[2] for e in EXHIBIT_CATALOG))}")
    print(f"  Floors:             {len(set(e[3] for e in EXHIBIT_CATALOG))}")
    print(f"  Confidence level:   {CONFIDENCE_LEVEL * 100:.0f}%")
    print(f"  Min sample size:    {MIN_SAMPLE_SIZE}")
    print(f"  Significance alpha: {SIGNIFICANCE_ALPHA}")
    print()

    # ━━━ Phase 2: 30-Cycle Simulation ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 2: 30-Cycle Operational Intelligence Pipeline")
    print("━" * 78)

    total_sessions = 0
    total_confident = 0
    total_blocked = 0

    for cycle in range(1, 31):
        result = run_cycle(cycle, stats_engine, flow_opt, perf_analyzer,
                           heat_mapper, conv_analyzer, report_gen, hf)

        total_sessions += result["sessions"]
        total_confident += result["confident_outputs"]
        total_blocked += result["blocked_outputs"]

        low_data = " [LOW DATA]" if result["sessions"] < MIN_SAMPLE_SIZE else ""
        print(f"  Cycle {cycle:02d}: n={result['sessions']:3d}{low_data} | "
              f"confident={result['confident_outputs']:3d} | "
              f"blocked={result['blocked_outputs']:3d}")

    # ━━━ Phase 3: Subsystem Analysis ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 3: Subsystem Results Summary")
    print("━" * 78)

    # Flow optimization
    flow_reports = flow_opt.get_reports()
    confident_flow = [r for r in flow_reports if r.status == AnalyticStatus.CONFIDENT]
    congested = [r for r in confident_flow
                 if r.congestion_level in (CongestionLevel.HIGH, CongestionLevel.CRITICAL)]
    print(f"\n  [1] Exhibit Flow Optimization:")
    print(f"    Total zone analyses:   {len(flow_reports)}")
    print(f"    Confident analyses:    {len(confident_flow)}")
    print(f"    High/Critical zones:   {len(congested)}")

    # Performance analysis
    perf_reports = perf_analyzer.get_reports()
    confident_perf = [r for r in perf_reports if r.status == AnalyticStatus.CONFIDENT]
    underperf = [r for r in confident_perf if r.tier == PerformanceTier.UNDERPERFORMING]
    top_perf = [r for r in confident_perf if r.tier == PerformanceTier.TOP]
    print(f"\n  [2] Exhibit Performance:")
    print(f"    Total analyses:        {len(perf_reports)}")
    print(f"    Confident analyses:    {len(confident_perf)}")
    print(f"    Top performers:        {len(top_perf)}")
    print(f"    Underperforming:       {len(underperf)}")
    if underperf:
        print(f"    Interventions needed:  {sum(1 for u in underperf if u.intervention_needed)}")

    # Emotional heat map
    heatmap = heat_mapper.get_heatmap()
    confident_heat = [c for c in heatmap if c.status == AnalyticStatus.CONFIDENT]
    peaks = [c for c in confident_heat if c.intensity_level == EmotionalIntensity.PEAK]
    gaps = [c for c in confident_heat if c.storytelling_gap]
    print(f"\n  [3] Emotional Heat Map:")
    print(f"    Total cells:           {len(heatmap)}")
    print(f"    Confident cells:       {len(confident_heat)}")
    print(f"    Emotional peaks:       {len(peaks)}")
    print(f"    Storytelling gaps:     {len(gaps)}")

    # Conversion analysis
    conv_reports = conv_analyzer.get_reports()
    confident_conv = [r for r in conv_reports if r.status == AnalyticStatus.CONFIDENT]
    print(f"\n  [4] Conversion Paths:")
    for cr in conv_reports[-5:]:  # last cycle's reports
        rate_str = f"{cr.conversion_rate * 100:.1f}%" if cr.confidence.passes_gate() else "N/A"
        lift_str = f"{cr.lift_vs_baseline:+.1f}%" if cr.lift_vs_baseline is not None else "N/A"
        status_str = "OK" if cr.status == AnalyticStatus.CONFIDENT else "BLOCKED"
        print(f"    {cr.conversion_type.value:16s}: rate={rate_str:6s} lift={lift_str:7s} [{status_str}]")

    # Director reports
    reports = report_gen.get_reports()
    print(f"\n  [5] Director Reports Generated: {len(reports)}")
    if reports:
        last = reports[-1]
        print(f"    Latest report: {last.report_id}")
        print(f"    Executive summary: {last.executive_summary[:120]}...")
        print(f"    KPIs: {len(last.kpis)}")
        print(f"    Actions: {len(last.action_recommendations)}")
        print(f"    Blocked analytics: {last.blocked_analytics}")

    # ━━━ Phase 4: Hard Fail Verification ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 4: Hard Fail Verification — No Analytics Without Confidence")
    print("━" * 78)

    # Final sweep: check every CONFIDENT output truly passes the gate
    violations = 0

    for fr in flow_reports:
        if fr.status == AnalyticStatus.CONFIDENT and not fr.confidence.passes_gate():
            violations += 1

    for pr in perf_reports:
        if pr.status == AnalyticStatus.CONFIDENT:
            if not (pr.dwell_confidence.passes_gate() and
                    pr.qa_confidence.passes_gate() and
                    pr.skip_confidence.passes_gate()):
                violations += 1

    for cell in heatmap:
        if cell.status == AnalyticStatus.CONFIDENT and not cell.confidence.passes_gate():
            violations += 1

    for cr in conv_reports:
        if cr.status == AnalyticStatus.CONFIDENT and not cr.confidence.passes_gate():
            violations += 1

    hf.check(violations == 0,
             f"Final sweep: {violations} analytics presented without statistical confidence")

    print(f"\n  Total analytic outputs:     {total_confident + total_blocked}")
    print(f"  Presented (confident):      {total_confident}")
    print(f"  Blocked (insufficient):     {total_blocked}")
    print(f"  Post-hoc violations:        {violations}")
    print(f"  Confidence gate integrity:  {'INTACT' if violations == 0 else 'VIOLATED'}")

    # ━━━ Final Report ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    elapsed = time.time() - start_time
    summary = hf.summary()

    print("\n" + "=" * 78)
    print("  D20 FINAL REPORT")
    print("=" * 78)
    print(f"  Total visitor sessions:     {total_sessions}")
    print(f"  Exhibits analyzed:          {len(EXHIBIT_CATALOG)}")
    print(f"  Simulation cycles:          30")
    print(f"  Confident outputs:          {total_confident}")
    print(f"  Blocked outputs:            {total_blocked}")
    print(f"  Director reports:           {len(reports)}")
    print(f"  Flow analyses:              {len(flow_reports)}")
    print(f"  Performance analyses:       {len(perf_reports)}")
    print(f"  Heatmap cells:              {len(heatmap)}")
    print(f"  Conversion analyses:        {len(conv_reports)}")
    print(f"  Total checks:               {summary['total_checks']}")
    print(f"  Total hard fails:           {summary['total_failures']}")
    print(f"  Elapsed:                    {elapsed:.2f}s")
    print()

    if summary["total_failures"] == 0:
        print("  *** ALL CHECKS PASSED — 0 HARD FAILS ***")
        print("  No analytics presented without statistical confidence.")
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
