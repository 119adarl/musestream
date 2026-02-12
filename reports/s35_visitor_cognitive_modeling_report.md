# S35 Visitor Cognitive Modeling Engine — Optimization Report

## Overview

Agent S35 builds a dynamic visitor cognitive profile vector and adapts narration across four axes for five visitor types, integrating with S21 (complexity gradient), S19 (concept mastery), and S23 (emotional stability).

**Hard Fail Condition**: Abrupt behavioral shifts mid-tour without gradual adaptation.

---

## Architecture

### Five Visitor Types
| Type | Curiosity | Abstraction | Emotional | Complexity | Pace |
|------|-----------|-------------|-----------|------------|------|
| First-time museum visitor | 0.35 | 0.20 | 0.60 | 0.20 | 0.35 |
| Art history student | 0.85 | 0.80 | 0.55 | 0.85 | 0.50 |
| Casual tourist | 0.45 | 0.35 | 0.65 | 0.30 | 0.65 |
| Family | 0.40 | 0.15 | 0.75 | 0.15 | 0.55 |
| Repeat power user (5+) | 0.90 | 0.70 | 0.50 | 0.75 | 0.60 |

### Profile Vector (5 dimensions, 0-1)
- **curiosityDepth**: How deep the visitor wants to go
- **abstractionTolerance**: Comfort with abstract/theoretical concepts
- **emotionalResponsiveness**: Sensitivity to emotional content
- **complexityComfort**: Comfort with technical language and layered arguments
- **pacePreference**: Preferred speed (0=slow/contemplative, 1=brisk)

### Four Adaptive Axes
1. **Pacing** — Stop duration and transition speed; blended from phase bias and `pacePreference`
2. **Abstraction density** — Abstract concepts per segment; driven by `abstractionTolerance`
3. **Question difficulty** — Engagement prompt complexity; driven by `complexityComfort` + `curiosityDepth`
4. **Reflection depth** — Contemplative content amount; driven by `emotionalResponsiveness` + inverse `pacePreference`

### Integration
- **S21 (Complexity Gradient)**: Base complexity ranges `[1,2] → [4,5]` scaled by `complexityComfort` (0.5–1.0 multiplier)
- **S19 (Concept Mastery)**: Explanation tier thresholds shifted by `curiosityDepth * 0.15` — higher curiosity = earlier access to abbreviated/familiar tiers
- **S23 (Emotional Stability)**: Emotional intensity bands `[0.15,0.35] → [0.55,0.85]` scaled by `emotionalResponsiveness` (0.6–1.0 multiplier)

### Gradual Adaptation Enforcement
- Profile evolves gradually via `evolveProfile()` — max 0.05 per dimension per step
- `clampDelta()` enforces `MAX_AXIS_DELTA = 0.25` between consecutive stops
- `detectAbruptShifts()` flags any violation post-hoc for Hard Fail detection

---

## 30-Cycle Results

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Languages | EN, ES, HE (10 each) |
| Total tests | 450 |
| Tests passed | 450 |
| Tests failed | 0 |
| Pass rate | 100.0% |
| Hard Fail violations | 0 |
| Visitor types per cycle | 5 |
| Stops per cycle | 50 (10 per visitor type) |

### Adaptive Axis Averages (across all visitor types)
| Axis | Average |
|------|---------|
| Pacing | 0.293 |
| Abstraction density | 0.261 |
| Question difficulty | 0.264 |
| Reflection depth | 0.308 |

---

## Test Matrix (all 15 tests × 30 cycles)

| ID | Name | Result |
|----|------|--------|
| pv-01 | All 5 visitor types have distinct baseline profiles | ALL PASS |
| pv-02 | Profile evolves gradually over tour | ALL PASS |
| ap-01 | Pacing differs across visitor types | ALL PASS |
| aa-01 | Abstraction density differs across visitor types | ALL PASS |
| aa-02 | Art history students get higher abstraction than families | ALL PASS |
| aq-01 | Question difficulty differs across visitor types | ALL PASS |
| ar-01 | Reflection depth differs across visitor types | ALL PASS |
| ig-01 | S21 complexity ranges produced for every stop | ALL PASS |
| ig-02 | S21 complexity ranges differ by visitor type | ALL PASS |
| ig-03 | S23 emotional bands differ by visitor type | ALL PASS |
| ga-01 | No abrupt axis shifts between consecutive stops | ALL PASS |
| ga-02 | Max axis delta <= 0.25 for all tours | ALL PASS |
| ba-01 | Optimized has 5 visitor types, naive has flat profiles | ALL PASS |
| ba-02 | Optimized axes vary more than naive | ALL PASS |
| hf-01 | HARD FAIL: No abrupt behavioral shifts mid-tour | ALL PASS |

---

## Hard Fail Analysis

**Condition**: Abrupt behavioral shifts mid-tour without gradual adaptation — any of the four adaptive axes changing by more than `MAX_AXIS_DELTA = 0.25` between consecutive stops.

**Result**: **ZERO violations** across 1,500 stops (30 cycles × 50 stops).

**Enforcement mechanism**: The `clampDelta()` function in `computeStopAdaptation()` proactively limits all axis transitions. The `detectAbruptShifts()` function validates post-hoc that no clamping failures occurred.

---

## Debugging History

### Issue: `ar-01` Reflection depth range below threshold (30 failures)
- **Root cause**: The reflection formula `bias * (0.4 + emotionalResponsiveness * 0.3 + (1 - pacePreference) * 0.3)` produced a factor range of ~0.105 across visitor types. After multiplying by phase biases and averaging across 10 stops, the overall range compressed to ~0.0496 — just under the 0.05 threshold.
- **Fix**: Increased emotionalResponsiveness weight from 0.3 to 0.5 and reduced the constant from 0.4 to 0.2, widening the factor range to ~0.140 and the final average range to ~0.066.

---

## Files

| File | Purpose |
|------|---------|
| `src/lib/planner/visitor-cognitive-modeling-engine.ts` | Core engine: types, profile evolution, adaptation, integration, tests |
| `scripts/s35-visitor-cognitive-modeling-optimizer.ts` | 30-cycle optimizer runner |
| `src/lib/planner/index.ts` | Barrel export (updated) |
| `src/lib/planner/planner-main.ts` | Main planner imports (updated) |
