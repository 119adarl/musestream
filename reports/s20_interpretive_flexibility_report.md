# S20 — Interpretive Flexibility Engine — Optimizer Report

Generated: 2026-02-11T20:30:44.997Z

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Total tests | 210 |
| Tests passed | 210 |
| Tests failed | 0 |
| Hard Fail violations | 0 |
| Total frames (optimized) | 720 |
| Total frames (naive) | 720 |
| Violations (optimized) | 0 |
| Violations (naive) | 1680 |

## Frames by Lens

| Lens | Optimized | Naive |
|------|-----------|-------|
| formalist | 240 | 240 |
| social-historical | 240 | 240 |
| material-technical | 240 | 240 |
| symbolic | 0 | 0 |

## Test Categories

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
| lens-generation | 30 | 30 | 100% |
| grounding | 30 | 30 | 100% |
| perspective-labeling | 30 | 30 | 100% |
| unsupported-claims | 30 | 30 | 100% |
| diversity | 30 | 30 | 100% |
| before-after | 30 | 30 | 100% |
| hard-fail | 30 | 30 | 100% |

## Per-Cycle Details

### Cycle 1 — EN

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 72)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 72 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 2 — ES

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 56)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 56 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 3 — HE

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 40)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 40 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 4 — EN

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 72)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 72 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 5 — ES

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 56)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 56 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 6 — HE

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 40)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 40 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 7 — EN

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 72)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 72 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 8 — ES

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 56)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 56 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 9 — HE

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 40)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 40 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 10 — EN

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 72)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 72 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 11 — ES

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 56)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 56 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 12 — HE

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 40)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 40 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 13 — EN

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 72)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 72 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 14 — ES

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 56)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 56 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 15 — HE

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 40)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 40 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 16 — EN

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 72)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 72 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 17 — ES

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 56)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 56 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 18 — HE

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 40)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 40 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 19 — EN

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 72)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 72 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 20 — ES

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 56)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 56 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 21 — HE

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 40)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 40 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 22 — EN

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 72)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 72 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 23 — ES

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 56)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 56 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 24 — HE

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 40)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 40 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 25 — EN

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 72)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 72 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 26 — ES

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 56)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 56 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 27 — HE

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 40)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 40 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 28 — EN

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 72)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 72 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 29 — ES

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 56)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 56 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |

### Cycle 30 — HE

- Frames: 24 (naive: 24)
- Violations: 0 (naive: 40)
- Avg grounding: 3.88
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| lg-01: 2-3 frames generated per exhibit | PASS | Range: 3-3 frames |
| gr-01: All frames grounded in metadata | PASS | Avg grounding fields: 3.88 |
| pl-01: All frames labeled as perspectives | PASS | 8/8 exhibits fully labeled |
| uc-01: Zero unsupported factual claims | PASS | 0 frames with unsupported claims |
| dv-01: At least 3 different lens types used across exhibits | PASS | 3 lens types used: formalist=8, social-historical=8, material-technical=8 |
| ba-01: Optimized has fewer violations than naive | PASS | Optimized: 0, Naive: 40 |
| hf-01: HARD FAIL: No interpretive perspective presented as fact | PASS | Zero fact-as-assertion violations across 24 frames |
