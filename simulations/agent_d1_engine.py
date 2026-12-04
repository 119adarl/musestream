#!/usr/bin/env python3
"""
Agent D1: Real-Time Behavioral Adaptation Engine
=================================================
Adapts narrative delivery in real-time based on visitor telemetry.
Classifies behavioral state and dynamically adjusts content compression,
reflection frequency, recap injection, and micro-silence insertion —
all while enforcing hard constraints on complexity gradient (S21),
emotional stability (S23), and duration caps (S38).

Run: python3 simulations/agent_d1_engine.py
"""

import math
import random
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

# ─────────────────────────────────────────────
# §1  CONSTANTS & CONSTRAINT CEILINGS
# ─────────────────────────────────────────────

NUM_CYCLES = 30
NUM_STOPS = 12  # narrative stops in the experience

# S21: Complexity Gradient — max delta between adjacent content blocks
S21_MAX_COMPLEXITY_DELTA = 0.20  # 0..1 scale

# S23: Emotional Stability — max tonal register shift per cycle
S23_MAX_REGISTER_SHIFT = 0.25  # hard fail threshold

# S38: Duration Caps (seconds)
S38_MIN_STOP_DURATION = 15.0
S38_MAX_STOP_DURATION = 180.0
S38_MAX_TOTAL_DURATION = 1800.0  # 30 min ceiling

# Micro-silence parameters
MICRO_SILENCE_BASE_SEC = 1.5
MICRO_SILENCE_MAX_SEC = 4.0

# Recap injection trigger
RECAP_SKIP_THRESHOLD = 2  # inject recap after N consecutive skips


# ─────────────────────────────────────────────
# §2  ENUMS & DATA MODELS
# ─────────────────────────────────────────────

class BehavioralState(Enum):
    FOCUSED = "Focused"
    SKIMMING = "Skimming"
    OVERLOADED = "Overloaded"
    CURIOUS = "Curious"
    DISTRACTED = "Distracted"


class PreferenceMode(Enum):
    DEEP = "deep"         # prefers long-form, reflective
    BALANCED = "balanced"  # default
    EXPRESS = "express"    # prefers compressed, fast


@dataclass
class VisitorTelemetry:
    """Raw signals collected per cycle."""
    linger_time: float = 0.0          # seconds at current stop
    skip_flag: bool = False           # visitor physically skipped this stop
    pause_resume_count: int = 0       # how many times paused/resumed
    walking_speed: float = 1.0        # m/s estimate (0.3–2.5 typical)
    ambient_noise_proxy: float = 0.3  # 0..1 (0=silent, 1=very loud)
    preference_mode: PreferenceMode = PreferenceMode.BALANCED


@dataclass
class StopContent:
    """Describes a single narrative stop."""
    stop_id: int
    base_duration: float          # seconds, unmodified
    complexity: float             # 0..1
    emotional_register: float     # 0..1 (0=calm, 1=intense)
    reflection_prompt: bool       # whether a reflection beat exists
    content_text: str = ""
    is_skipped: bool = False
    delivered_duration: float = 0.0


@dataclass
class AdaptationAction:
    """Output of the adaptation engine for one cycle."""
    cycle: int
    stop_id: int
    behavioral_state: BehavioralState
    compression_factor: float       # <1 = compress, >1 = expand
    reflection_included: bool
    recap_injected: bool
    micro_silence_sec: float
    delivered_duration: float
    tonal_register: float
    complexity_delivered: float
    constraint_violations: list = field(default_factory=list)
    hard_fail: bool = False
    notes: list = field(default_factory=list)


# ─────────────────────────────────────────────
# §3  TELEMETRY SIMULATOR
# ─────────────────────────────────────────────

class TelemetrySimulator:
    """Generates plausible visitor telemetry for testing."""

    def __init__(self, seed: int = 42):
        self.rng = random.Random(seed)
        self.consecutive_skips = 0
        self.fatigue = 0.0  # accumulates over time

    def generate(self, cycle: int, stop: StopContent) -> VisitorTelemetry:
        self.fatigue = min(1.0, self.fatigue + self.rng.uniform(0.01, 0.04))

        # Skip probability rises with fatigue and complexity
        skip_prob = 0.05 + 0.35 * self.fatigue + 0.15 * stop.complexity
        skip = self.rng.random() < skip_prob

        if skip:
            self.consecutive_skips += 1
        else:
            self.consecutive_skips = 0

        # Walking speed: faster when fatigued or skimming
        base_speed = 1.0 + 0.8 * self.fatigue + (0.6 if skip else 0.0)
        walking_speed = max(0.3, min(2.5, base_speed + self.rng.gauss(0, 0.15)))

        # Linger: short if skipping, otherwise varies with engagement
        if skip:
            linger = self.rng.uniform(0, 3.0)
        else:
            engagement = max(0.1, 1.0 - self.fatigue)
            linger = stop.base_duration * engagement * self.rng.uniform(0.5, 1.4)

        # Pause/resume: curious visitors pause more
        pause_count = 0
        if not skip and self.rng.random() < 0.3:
            pause_count = self.rng.randint(1, 4)

        # Noise proxy: gradual random walk
        noise = max(0.0, min(1.0, 0.3 + self.rng.gauss(0, 0.15) + 0.1 * self.fatigue))

        # Preference mode: mostly balanced, occasional shift
        mode = PreferenceMode.BALANCED
        r = self.rng.random()
        if r < 0.15:
            mode = PreferenceMode.DEEP
        elif r > 0.85:
            mode = PreferenceMode.EXPRESS

        return VisitorTelemetry(
            linger_time=round(linger, 2),
            skip_flag=skip,
            pause_resume_count=pause_count,
            walking_speed=round(walking_speed, 2),
            ambient_noise_proxy=round(noise, 3),
            preference_mode=mode,
        )

    @property
    def recent_consecutive_skips(self) -> int:
        return self.consecutive_skips


# ─────────────────────────────────────────────
# §4  BEHAVIORAL STATE CLASSIFIER
# ─────────────────────────────────────────────

class StateClassifier:
    """
    Classifies visitor into one of five behavioral states using
    a weighted feature vector derived from telemetry.
    """

    # State centroids in feature space:
    #   [norm_linger, skip(0/1), pause_freq, speed_norm, noise_norm]
    CENTROIDS = {
        BehavioralState.FOCUSED:    [0.85, 0.0, 0.15, 0.30, 0.20],
        BehavioralState.CURIOUS:    [0.70, 0.0, 0.55, 0.40, 0.25],
        BehavioralState.SKIMMING:   [0.20, 0.6, 0.05, 0.75, 0.35],
        BehavioralState.OVERLOADED: [0.40, 0.3, 0.10, 0.55, 0.60],
        BehavioralState.DISTRACTED: [0.30, 0.4, 0.30, 0.60, 0.70],
    }

    FEATURE_WEIGHTS = [0.25, 0.25, 0.15, 0.20, 0.15]

    def classify(self, telemetry: VisitorTelemetry, stop: StopContent) -> BehavioralState:
        # Normalize features to 0..1
        norm_linger = min(1.0, telemetry.linger_time / max(stop.base_duration, 1.0))
        skip_val = 1.0 if telemetry.skip_flag else 0.0
        pause_freq = min(1.0, telemetry.pause_resume_count / 4.0)
        speed_norm = min(1.0, telemetry.walking_speed / 2.5)
        noise_norm = telemetry.ambient_noise_proxy

        vec = [norm_linger, skip_val, pause_freq, speed_norm, noise_norm]

        # Weighted Euclidean distance to each centroid
        best_state = BehavioralState.FOCUSED
        best_dist = float("inf")

        for state, centroid in self.CENTROIDS.items():
            dist = sum(
                w * (v - c) ** 2
                for w, v, c in zip(self.FEATURE_WEIGHTS, vec, centroid)
            )
            if dist < best_dist:
                best_dist = dist
                best_state = state

        return best_state


# ─────────────────────────────────────────────
# §5  ADAPTATION ENGINE (core logic)
# ─────────────────────────────────────────────

class AdaptationEngine:
    """
    The heart of Agent D1. Takes behavioral state + telemetry
    and produces adaptation actions constrained by S21/S23/S38.
    """

    # Compression targets per state
    COMPRESSION_MAP = {
        BehavioralState.FOCUSED:    1.10,  # slight expansion
        BehavioralState.CURIOUS:    1.20,  # expand further
        BehavioralState.SKIMMING:   0.55,  # heavy compression
        BehavioralState.OVERLOADED: 0.65,  # moderate compression
        BehavioralState.DISTRACTED: 0.70,  # mild compression
    }

    # Reflection probability per state
    REFLECTION_PROB = {
        BehavioralState.FOCUSED:    0.90,
        BehavioralState.CURIOUS:    0.95,
        BehavioralState.SKIMMING:   0.15,
        BehavioralState.OVERLOADED: 0.30,
        BehavioralState.DISTRACTED: 0.20,
    }

    # Micro-silence multiplier per state
    SILENCE_MULT = {
        BehavioralState.FOCUSED:    1.0,
        BehavioralState.CURIOUS:    1.0,
        BehavioralState.SKIMMING:   0.5,
        BehavioralState.OVERLOADED: 1.8,
        BehavioralState.DISTRACTED: 1.4,
    }

    def __init__(self):
        self.prev_register = 0.5
        self.prev_complexity = 0.5
        self.total_delivered_time = 0.0
        self.rng = random.Random(99)

    def adapt(
        self,
        cycle: int,
        stop: StopContent,
        state: BehavioralState,
        telemetry: VisitorTelemetry,
        consecutive_skips: int,
    ) -> AdaptationAction:
        violations = []
        notes = []
        hard_fail = False

        # ── Compression / expansion factor ──
        base_cf = self.COMPRESSION_MAP[state]

        # Preference mode modifier
        if telemetry.preference_mode == PreferenceMode.DEEP:
            base_cf *= 1.15
            notes.append("pref:deep → +15% expansion")
        elif telemetry.preference_mode == PreferenceMode.EXPRESS:
            base_cf *= 0.80
            notes.append("pref:express → -20% compression")

        # Ambient noise: compress if loud (speech less effective)
        if telemetry.ambient_noise_proxy > 0.6:
            noise_penalty = 0.9 - 0.2 * (telemetry.ambient_noise_proxy - 0.6)
            base_cf *= noise_penalty
            notes.append(f"noise={telemetry.ambient_noise_proxy:.2f} → compress")

        compression_factor = round(max(0.30, min(1.50, base_cf)), 3)

        # ── Duration ──
        raw_duration = stop.base_duration * compression_factor

        # S38 guard: clamp per-stop duration
        delivered_duration = max(S38_MIN_STOP_DURATION, min(S38_MAX_STOP_DURATION, raw_duration))

        # S38 guard: total duration ceiling
        remaining_budget = S38_MAX_TOTAL_DURATION - self.total_delivered_time
        if remaining_budget <= 0:
            delivered_duration = 0.0
            notes.append("S38 budget exhausted → zero duration")
        elif delivered_duration > remaining_budget:
            delivered_duration = max(0.0, remaining_budget)
            notes.append("S38 total ceiling hit → clamped duration")

        self.total_delivered_time += delivered_duration

        # ── Complexity gradient (S21) ──
        target_complexity = stop.complexity * compression_factor
        target_complexity = max(0.0, min(1.0, target_complexity))

        delta = abs(target_complexity - self.prev_complexity)
        if delta > S21_MAX_COMPLEXITY_DELTA:
            # Smooth toward previous to stay within gradient
            direction = 1 if target_complexity > self.prev_complexity else -1
            target_complexity = self.prev_complexity + direction * S21_MAX_COMPLEXITY_DELTA
            target_complexity = max(0.0, min(1.0, target_complexity))
            notes.append(f"S21 gradient clamp: Δ={delta:.3f} → smoothed")

        complexity_delivered = round(target_complexity, 4)
        self.prev_complexity = complexity_delivered

        # ── Tonal register (S23) ──
        target_register = stop.emotional_register
        # State modifiers
        if state == BehavioralState.OVERLOADED:
            target_register *= 0.75  # calm down
        elif state == BehavioralState.CURIOUS:
            target_register *= 1.10  # lean in

        target_register = max(0.0, min(1.0, target_register))
        register_delta = abs(target_register - self.prev_register)

        if register_delta > S23_MAX_REGISTER_SHIFT:
            # Preventive clamp — pull register to safe margin within threshold
            direction = 1 if target_register > self.prev_register else -1
            target_register = self.prev_register + direction * (S23_MAX_REGISTER_SHIFT - 0.02)
            target_register = max(0.0, min(1.0, target_register))
            clamped_delta = abs(target_register - self.prev_register)
            violations.append(
                f"S23 near-violation: raw Δ={register_delta:.3f} → clamped Δ={clamped_delta:.3f}"
            )

        tonal_register = round(target_register, 4)
        prev_register_snapshot = self.prev_register  # capture before update
        self.prev_register = tonal_register

        # ── Reflection frequency scaling ──
        reflection_base = self.REFLECTION_PROB[state]
        # Scale down if duration compressed heavily
        if compression_factor < 0.70:
            reflection_base *= 0.5
        reflection_included = self.rng.random() < reflection_base

        # ── Recap injection ──
        recap_injected = False
        if consecutive_skips >= RECAP_SKIP_THRESHOLD and not stop.is_skipped:
            recap_injected = True
            # Recap adds modest time, but must not violate S38
            recap_time = min(15.0, delivered_duration * 0.20)
            recap_budget = S38_MAX_TOTAL_DURATION - self.total_delivered_time
            recap_time = max(0.0, min(recap_time, recap_budget))
            delivered_duration = min(S38_MAX_STOP_DURATION, delivered_duration + recap_time)
            self.total_delivered_time += recap_time
            notes.append(f"recap injected ({consecutive_skips} skips) +{recap_time:.1f}s")

        # ── Micro-silence insertion ──
        silence_mult = self.SILENCE_MULT[state]
        micro_silence = MICRO_SILENCE_BASE_SEC * silence_mult

        # Extra silence if overloaded + high complexity
        if state == BehavioralState.OVERLOADED and complexity_delivered > 0.6:
            micro_silence += 1.0
            notes.append("extra silence: overloaded + high complexity")

        micro_silence = round(min(MICRO_SILENCE_MAX_SEC, micro_silence), 2)

        # ── Narrative arc integrity checks ──
        # Hard fail 1: recap + extreme compression = arc break
        if recap_injected and compression_factor < 0.50:
            hard_fail = True
            violations.append(
                "HARD FAIL: narrative arc break — recap + extreme compression conflict"
            )

        # Hard fail 2: verify the S23 clamp actually succeeded
        # (prev_register was already updated, so re-derive the applied shift)
        applied_shift = abs(tonal_register - prev_register_snapshot)
        if applied_shift > S23_MAX_REGISTER_SHIFT:
            hard_fail = True
            violations.append(
                f"HARD FAIL: post-clamp tonal shift {applied_shift:.3f} > {S23_MAX_REGISTER_SHIFT}"
            )

        return AdaptationAction(
            cycle=cycle,
            stop_id=stop.stop_id,
            behavioral_state=state,
            compression_factor=compression_factor,
            reflection_included=reflection_included,
            recap_injected=recap_injected,
            micro_silence_sec=micro_silence,
            delivered_duration=round(delivered_duration, 2),
            tonal_register=tonal_register,
            complexity_delivered=complexity_delivered,
            constraint_violations=violations,
            hard_fail=hard_fail,
            notes=notes,
        )


# ─────────────────────────────────────────────
# §6  STOP CATALOG (narrative content)
# ─────────────────────────────────────────────

def build_stop_catalog() -> list[StopContent]:
    """12 stops with rising-falling complexity/emotional arc."""
    stops = [
        StopContent(0,  45, 0.20, 0.30, True,  "Opening — orientation and welcome"),
        StopContent(1,  60, 0.30, 0.35, False, "Historical context — setting the scene"),
        StopContent(2,  75, 0.45, 0.45, True,  "First encounter — primary artifact"),
        StopContent(3,  90, 0.55, 0.55, True,  "Deepening — layered narrative"),
        StopContent(4, 100, 0.65, 0.65, False, "Complexity peak — interconnected themes"),
        StopContent(5, 110, 0.75, 0.75, True,  "Emotional crescendo — personal stories"),
        StopContent(6, 105, 0.70, 0.80, True,  "Climax — central revelation"),
        StopContent(7,  95, 0.60, 0.70, False, "Aftermath — processing the impact"),
        StopContent(8,  80, 0.50, 0.55, True,  "Wider lens — broader implications"),
        StopContent(9,  65, 0.40, 0.45, False, "Quiet interlude — contemplation"),
        StopContent(10, 55, 0.35, 0.40, True,  "Convergence — threads coming together"),
        StopContent(11, 50, 0.25, 0.35, True,  "Closing — farewell and reflection"),
    ]
    return stops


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
BG_RED = "\033[41m"
BLUE = "\033[94m"

STATE_COLORS = {
    BehavioralState.FOCUSED:    GREEN,
    BehavioralState.CURIOUS:    CYAN,
    BehavioralState.SKIMMING:   YELLOW,
    BehavioralState.OVERLOADED: RED,
    BehavioralState.DISTRACTED: MAGENTA,
}

STATE_ICONS = {
    BehavioralState.FOCUSED:    "◉",
    BehavioralState.CURIOUS:    "◈",
    BehavioralState.SKIMMING:   "▸",
    BehavioralState.OVERLOADED: "◆",
    BehavioralState.DISTRACTED: "○",
}


def bar(value: float, width: int = 20, fill: str = "█", empty: str = "░") -> str:
    n = int(round(value * width))
    return fill * n + empty * (width - n)


def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 74}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D1 — Real-Time Behavioral Adaptation Engine{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 74}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Stops: {NUM_STOPS}  |  "
          f"S21 Δmax: {S21_MAX_COMPLEXITY_DELTA}  |  "
          f"S23 Δmax: {S23_MAX_REGISTER_SHIFT}  |  "
          f"S38 cap: {S38_MAX_TOTAL_DURATION}s{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 74}{RESET}")
    print()


def render_cycle(action: AdaptationAction, telemetry: VisitorTelemetry, stop: StopContent):
    state = action.behavioral_state
    sc = STATE_COLORS[state]
    icon = STATE_ICONS[state]

    # Cycle header
    skip_tag = f"  {RED}[SKIPPED]{RESET}" if stop.is_skipped else ""
    print(f"{BOLD}{WHITE}  CYCLE {action.cycle:02d}{RESET}  │  "
          f"Stop {action.stop_id:02d}: {DIM}{stop.content_text}{RESET}{skip_tag}")

    # State + telemetry
    print(f"    {sc}{icon} {state.value:11s}{RESET}  │  "
          f"linger={telemetry.linger_time:6.1f}s  "
          f"speed={telemetry.walking_speed:.2f}m/s  "
          f"noise={telemetry.ambient_noise_proxy:.2f}  "
          f"pauses={telemetry.pause_resume_count}  "
          f"mode={telemetry.preference_mode.value}")

    # Adaptation outputs
    cf = action.compression_factor
    cf_label = "compress" if cf < 1.0 else ("expand " if cf > 1.0 else "neutral")
    cf_color = YELLOW if cf < 1.0 else (CYAN if cf > 1.0 else WHITE)

    print(f"    {cf_color}CF={cf:.3f} ({cf_label}){RESET}  │  "
          f"duration={action.delivered_duration:6.1f}s  "
          f"reflect={'✓' if action.reflection_included else '·'}  "
          f"recap={'▶ YES' if action.recap_injected else '·    '}  "
          f"silence={action.micro_silence_sec:.1f}s")

    # Complexity + register bars
    print(f"    complexity {bar(action.complexity_delivered, 16)} {action.complexity_delivered:.3f}  │  "
          f"register {bar(action.tonal_register, 16)} {action.tonal_register:.3f}")

    # Notes
    if action.notes:
        for note in action.notes:
            print(f"    {DIM}↳ {note}{RESET}")

    # Violations
    if action.constraint_violations:
        for v in action.constraint_violations:
            color = BG_RED + WHITE + BOLD if action.hard_fail else YELLOW
            print(f"    {color}⚠ {v}{RESET}")

    print(f"  {DIM}{'─' * 70}{RESET}")


def render_summary(actions: list[AdaptationAction], total_time: float):
    print()
    print(f"{BOLD}{WHITE}{'═' * 74}{RESET}")
    print(f"{BOLD}{WHITE}  SUMMARY — 30-CYCLE ADAPTATION REPORT{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 74}{RESET}")
    print()

    # State distribution
    state_counts: dict[BehavioralState, int] = {}
    for a in actions:
        state_counts[a.behavioral_state] = state_counts.get(a.behavioral_state, 0) + 1

    print(f"  {BOLD}Behavioral State Distribution:{RESET}")
    for state in BehavioralState:
        count = state_counts.get(state, 0)
        pct = count / len(actions) * 100
        sc = STATE_COLORS[state]
        icon = STATE_ICONS[state]
        b = bar(pct / 100, 25)
        print(f"    {sc}{icon} {state.value:11s}{RESET}  {b}  {count:2d} ({pct:4.1f}%)")
    print()

    # Compression stats
    cfs = [a.compression_factor for a in actions]
    print(f"  {BOLD}Compression Factor:{RESET}")
    print(f"    min={min(cfs):.3f}  max={max(cfs):.3f}  "
          f"mean={sum(cfs)/len(cfs):.3f}  "
          f"median={sorted(cfs)[len(cfs)//2]:.3f}")
    print()

    # Duration
    durations = [a.delivered_duration for a in actions]
    total_del = sum(durations)
    print(f"  {BOLD}Delivered Time:{RESET}")
    print(f"    total={total_del:.1f}s ({total_del/60:.1f}min)  "
          f"avg/stop={total_del/len(actions):.1f}s  "
          f"S38 cap={S38_MAX_TOTAL_DURATION}s {'✓ PASS' if total_del <= S38_MAX_TOTAL_DURATION else '✗ FAIL'}")
    print()

    # Recaps & reflections
    recaps = sum(1 for a in actions if a.recap_injected)
    reflects = sum(1 for a in actions if a.reflection_included)
    silences = [a.micro_silence_sec for a in actions]
    print(f"  {BOLD}Interventions:{RESET}")
    print(f"    recaps injected:  {recaps}")
    print(f"    reflections kept: {reflects}/{len(actions)}")
    print(f"    avg micro-silence: {sum(silences)/len(silences):.2f}s  "
          f"max: {max(silences):.2f}s")
    print()

    # Constraint compliance
    violations = [v for a in actions for v in a.constraint_violations]
    hard_fails = [a for a in actions if a.hard_fail]
    print(f"  {BOLD}Constraint Compliance:{RESET}")
    print(f"    S21 complexity gradient violations smoothed: "
          f"{sum(1 for v in violations if 'S21' in v)}")
    print(f"    S23 tonal register near-violations clamped: "
          f"{sum(1 for v in violations if 'S23' in v)}")
    print(f"    S38 duration cap enforcements: "
          f"{sum(1 for a in actions for n in a.notes if 'S38' in n)}")
    print(f"    Hard fails: {len(hard_fails)}  "
          f"{'→ ' + RED + 'ENGINE FLAGGED' + RESET if hard_fails else '→ ' + GREEN + 'ALL CLEAR' + RESET}")
    print()

    # Narrative arc continuity
    complexities = [a.complexity_delivered for a in actions]
    registers = [a.tonal_register for a in actions]
    max_c_delta = max(
        abs(complexities[i] - complexities[i - 1]) for i in range(1, len(complexities))
    )
    max_r_delta = max(
        abs(registers[i] - registers[i - 1]) for i in range(1, len(registers))
    )
    print(f"  {BOLD}Narrative Arc Integrity:{RESET}")
    print(f"    max complexity Δ: {max_c_delta:.4f}  "
          f"(limit {S21_MAX_COMPLEXITY_DELTA}) "
          f"{'✓' if max_c_delta <= S21_MAX_COMPLEXITY_DELTA + 0.001 else '✗'}")
    print(f"    max register  Δ: {max_r_delta:.4f}  "
          f"(limit {S23_MAX_REGISTER_SHIFT}) "
          f"{'✓' if max_r_delta <= S23_MAX_REGISTER_SHIFT else '✗'}")
    print()

    print(f"  {DIM}Engine runtime: {total_time:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 74}{RESET}")
    print()


# ─────────────────────────────────────────────
# §8  MAIN LOOP — 30 CYCLES
# ─────────────────────────────────────────────

def run_engine():
    render_header()

    stops = build_stop_catalog()
    telemetry_sim = TelemetrySimulator(seed=42)
    classifier = StateClassifier()
    engine = AdaptationEngine()

    all_actions: list[AdaptationAction] = []

    t0 = time.perf_counter()

    for cycle in range(NUM_CYCLES):
        # Map cycle → stop (cycles can revisit stops or advance)
        # Simple model: first 12 cycles = one pass, then remaining cycles
        # simulate revisits / continued engagement with later stops
        if cycle < NUM_STOPS:
            stop_idx = cycle
        else:
            # Weighted toward later stops (visitor circling back)
            rng = random.Random(cycle * 7)
            stop_idx = rng.randint(NUM_STOPS // 2, NUM_STOPS - 1)

        stop = stops[stop_idx]

        # Generate telemetry
        telemetry = telemetry_sim.generate(cycle, stop)

        # Mark skip on stop object for downstream logic
        stop.is_skipped = telemetry.skip_flag

        # Classify behavioral state
        state = classifier.classify(telemetry, stop)

        # Run adaptation
        action = engine.adapt(
            cycle=cycle,
            stop=stop,
            state=state,
            telemetry=telemetry,
            consecutive_skips=telemetry_sim.recent_consecutive_skips,
        )

        all_actions.append(action)
        render_cycle(action, telemetry, stop)

    elapsed = time.perf_counter() - t0
    render_summary(all_actions, elapsed)


if __name__ == "__main__":
    run_engine()
