# S38 Audio-Time Synchronization & Breath Cadence Engine — Optimization Report

## Summary

| Metric                  | Value         |
|-------------------------|---------------|
| Total cycles            | 30            |
| Total tests             | 450           |
| Total passed            | 450           |
| Total failed            | 0             |
| Hard Fail violations    | 0             |
| Pass rate               | 100.0%        |

## Tour Matrix

Ran 30 cycles across:
- **Tour shapes**: 6-stop (standard) and 13-stop (extended)
- **Languages**: EN, ES, HE
- **Modes**: Solo, Family, Scholarly

Each cycle produces 6 tours (2 shapes × 3 modes) with 57 total stops per cycle (6 + 6 + 6 + 13 + 13 + 13 = 57).

## WPM Models

| Language | Mode      | Base WPM | Pause Overhead | Effective WPM |
|----------|-----------|----------|----------------|---------------|
| EN       | Solo      | 150      | 1.12           | 133.9         |
| EN       | Family    | 165      | 1.08           | 152.8         |
| EN       | Scholarly | 132      | 1.18           | 111.9         |
| ES       | Solo      | 140      | 1.12           | 125.0         |
| ES       | Family    | 154      | 1.08           | 142.6         |
| ES       | Scholarly | 123      | 1.18           | 104.5         |
| HE       | Solo      | 130      | 1.12           | 116.1         |
| HE       | Family    | 143      | 1.08           | 132.4         |
| HE       | Scholarly | 114      | 1.18           | 96.9          |

## Duration Alignment

| Metric                     | EN     | ES     | HE     |
|----------------------------|--------|--------|--------|
| Avg deviation              | 1.3%   | 1.4%   | 1.2%   |
| Max deviation              | 4.8%   | 4.6%   | 4.2%   |
| Stops within ±5% tolerance | 100%   | 100%   | 100%   |
| Stops >10% (Hard Fail)     | 0      | 0      | 0      |

## Sentence Cadence

- All optimized narrations have max sentence length ≤ 22 words
- Average sentence length: 6–18 words across all tours
- Sentence length distribution is well-shaped across short (6–10), medium (11–15), and long (16–22) buckets

## Breath Cluster Analysis

- Zero oversized breath units (>22 words) across all 30 cycles
- All narrations are breath-friendly with natural clause/phrase boundaries

## Pause Alignment

- Zero mid-sentence pause injections across all 30 cycles
- All pauses placed at sentence boundaries
- Visual focal pauses inserted before observation directives ("look at", "notice", "observe")

## Clause Stacking

- Zero triple-dependent clause stacking detected
- Hebrew clause detection uses specific multi-word markers (אשר, כאשר, מפני ש, etc.) to avoid false positives from the common ש prefix

## Reflection Overlap

- Zero reflection overlaps into walking segments
- Reflection stops that precede walking transitions complete within their target time + 30s transition buffer
- Final reflection stops (no walking segment after) are correctly excluded from overlap checks

## Optimizations Applied

| Language | Avg Optimizations per Cycle |
|----------|----------------------------|
| EN       | ~18                        |
| ES       | ~52                        |
| HE       | ~124                       |

Hebrew requires the most optimizations due to its shorter word tokens requiring more word-count adjustments. Spanish requires moderate optimizations. English requires the fewest.

Optimizations include:
- Breaking sentences >22 words into two
- Merging choppy fragments (<4 words) with previous sentence
- Trimming trailing sentences when duration exceeds +5%
- Adding padding sentences when duration falls below -5%

## Before/After (Optimized vs Naive)

| Metric               | Optimized | Naive |
|----------------------|-----------|-------|
| Tolerance rate       | 100%      | 0%    |
| Hard fail deviations | 0         | 57    |

The naive baseline (no word-count targeting, no optimization) produces 0% of stops within tolerance, confirming the optimization engine's necessity.

## Test Matrix (all 15 tests × 30 cycles = 450)

| Test ID | Name                                          | Result   |
|---------|-----------------------------------------------|----------|
| wpm-01  | WPM models differ by mode                     | ALL PASS |
| da-01   | Avg duration deviation ≤ 5%                   | ALL PASS |
| da-02   | ≥ 80% stops within ±5% tolerance              | ALL PASS |
| da-03   | Max deviation ≤ 10% (Hard Fail threshold)     | ALL PASS |
| sc-01   | No sentences > 22 words                       | ALL PASS |
| sc-02   | Avg sentence length 6–18 words                | ALL PASS |
| bc-01   | Zero oversized breath units                   | ALL PASS |
| pa-01   | Zero mid-sentence pause injections            | ALL PASS |
| pa-02   | Focal pauses placed for visual focal points   | ALL PASS |
| cs-01   | Zero triple-dependent clause stacking         | ALL PASS |
| ro-01   | Zero reflection overlaps into walking segments| ALL PASS |
| op-01   | Optimizations applied in tours                | ALL PASS |
| ba-01   | Optimized better tolerance than naive          | ALL PASS |
| ba-02   | Optimized fewer hard fails than naive          | ALL PASS |
| hf-01   | HARD FAIL: No >10% deviation, breath-friendly, no overlap | ALL PASS |

## Hard Fail Conditions

| Condition                       | Status  | Details                                               |
|---------------------------------|---------|-------------------------------------------------------|
| Stop duration deviates >10%     | CLEAR   | Max deviation 4.8% (well within 10% threshold)        |
| Breath-unfriendly segments      | CLEAR   | Zero oversized breath units across all cycles          |
| Reflection overlaps into walking| CLEAR   | Zero overflows; all reflections fit within time windows|

## Integration Points

- **S4 Silence Engine**: Pause placement alignment verified — all pauses at sentence boundaries, no mid-sentence injection
- **Phase Budget System**: Stop durations derived from phase-based time targets (orientation/rising/climax/reflection)
- **Walking Speed**: Transition durations calibrated to museum pace (~1.2 m/s, ~36m between stops, ~30s transitions)

## Architecture

```
audio-time-sync-engine.ts
├── WPM Model (per language × mode)
├── Narration Generator (sentence pool × phase × word-count builder)
├── TTS Duration Estimator (word-count / effective-WPM)
├── Optimization Engine
│   ├── Long sentence breaker (>22 words)
│   ├── Fragment merger (<4 words)
│   ├── Duration trimmer (excess sentences)
│   └── Duration padder (deficit padding)
├── Measurement Suite
│   ├── Sentence analysis (length distribution)
│   ├── Breath cluster analysis (max 22-word units)
│   ├── Pause alignment (boundary check)
│   ├── Clause stacking (triple-dependent detection)
│   ├── Reflection overlap (walking segment overflow)
│   └── Focal pause insertion (visual directives)
└── Acceptance Tests (15 tests × 30 cycles)
```

## Debugging Notes

### Fix 1: Narration Word Count Targeting
**Problem**: Initial narration templates produced ~50–100 words per stop, but target time windows required 150–250 words (at 110–150 effective WPM). This caused 65–85% duration deviation.

**Root cause**: Fixed template strings couldn't scale to different target durations across modes and tour shapes.

**Fix**: Replaced fixed templates with per-phase sentence pools (13–15 sentences each) and a `buildToWordCount()` function that cycles through the pool, selecting sentences until reaching the target word count. A two-phase approach first fills to near-target, then uses shortest-available sentences to fill remaining deficit within 5%.

### Fix 2: Hebrew Clause Stacking False Positives
**Problem**: The Hebrew dependent-clause marker regex included `ש` (shin), which is a single-letter prefix meaning "that/which" but also appears as the first letter of many unrelated words (שימו, שלכם, שונה).

**Root cause**: Single-character regex matched too broadly against Hebrew text.

**Fix**: Replaced the broad `ש` pattern with specific multi-word clause markers: `אשר`, `כאשר`, `מפני ש`, `למרות ש`, `בזמן ש`, `היכן ש`, `משום ש`, `כיוון ש`, `בגלל ש`.

### Fix 3: Reflection Overlap Last-Stop False Positive
**Problem**: The last reflection stop (final stop of every tour) was flagged as overlapping into a walking segment even though no walking segment exists after it.

**Root cause**: The overlap check compared `estimatedDuration > target + transitionDuration`, but the last stop has `transitionDuration = 0`, so any narration even 0.1s over target was flagged.

**Fix**: Added a guard: only check reflection overlap for stops with `hasTransitionAfter = true`. Final stops (no transition) are excluded since there's no walking segment to overlap into.
