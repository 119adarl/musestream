# S21 — Intellectual Challenge Gradient — Optimizer Report

Generated: 2026-02-11T20:39:17.820Z

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Total tests | 300 |
| Tests passed | 300 |
| Tests failed | 0 |
| Hard Fail violations | 0 |
| Spike violations (optimized) | 0 |
| Spike violations (naive) | 60 |
| Gradient adjustments | 80 |

## Test Categories

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
| phase-alignment | 120 | 120 | 100% |
| concept-stacking | 30 | 30 | 100% |
| scaffolding | 30 | 30 | 100% |
| gradient-shape | 60 | 60 | 100% |
| before-after | 30 | 30 | 100% |
| hard-fail | 30 | 30 | 100% |

## Per-Cycle Details

### Cycle 1 — EN

- Gradient: 2(o) → 3(r) → 4(r) → 4(r) → 5(c) → 5(c) → 4(r) → 4(r)
- Naive:    5(o) → 5(r) → 1(r) → 5(r) → 1(c) → 2(c) → 5(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [2] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [3, 4, 4] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [5, 5] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [4, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 5, Tour max: 5 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 2, Climax max: 5 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 2 — ES

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 3(r)
- Naive:    3(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 3] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 3 — HE

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 4(r)
- Naive:    4(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 4 — EN

- Gradient: 2(o) → 3(r) → 4(r) → 4(r) → 5(c) → 5(c) → 4(r) → 4(r)
- Naive:    5(o) → 5(r) → 1(r) → 5(r) → 1(c) → 2(c) → 5(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [2] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [3, 4, 4] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [5, 5] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [4, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 5, Tour max: 5 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 2, Climax max: 5 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 5 — ES

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 3(r)
- Naive:    3(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 3] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 6 — HE

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 4(r)
- Naive:    4(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 7 — EN

- Gradient: 2(o) → 3(r) → 4(r) → 4(r) → 5(c) → 5(c) → 4(r) → 4(r)
- Naive:    5(o) → 5(r) → 1(r) → 5(r) → 1(c) → 2(c) → 5(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [2] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [3, 4, 4] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [5, 5] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [4, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 5, Tour max: 5 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 2, Climax max: 5 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 8 — ES

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 3(r)
- Naive:    3(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 3] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 9 — HE

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 4(r)
- Naive:    4(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 10 — EN

- Gradient: 2(o) → 3(r) → 4(r) → 4(r) → 5(c) → 5(c) → 4(r) → 4(r)
- Naive:    5(o) → 5(r) → 1(r) → 5(r) → 1(c) → 2(c) → 5(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [2] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [3, 4, 4] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [5, 5] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [4, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 5, Tour max: 5 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 2, Climax max: 5 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 11 — ES

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 3(r)
- Naive:    3(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 3] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 12 — HE

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 4(r)
- Naive:    4(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 13 — EN

- Gradient: 2(o) → 3(r) → 4(r) → 4(r) → 5(c) → 5(c) → 4(r) → 4(r)
- Naive:    5(o) → 5(r) → 1(r) → 5(r) → 1(c) → 2(c) → 5(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [2] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [3, 4, 4] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [5, 5] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [4, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 5, Tour max: 5 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 2, Climax max: 5 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 14 — ES

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 3(r)
- Naive:    3(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 3] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 15 — HE

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 4(r)
- Naive:    4(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 16 — EN

- Gradient: 2(o) → 3(r) → 4(r) → 4(r) → 5(c) → 5(c) → 4(r) → 4(r)
- Naive:    5(o) → 5(r) → 1(r) → 5(r) → 1(c) → 2(c) → 5(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [2] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [3, 4, 4] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [5, 5] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [4, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 5, Tour max: 5 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 2, Climax max: 5 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 17 — ES

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 3(r)
- Naive:    3(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 3] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 18 — HE

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 4(r)
- Naive:    4(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 19 — EN

- Gradient: 2(o) → 3(r) → 4(r) → 4(r) → 5(c) → 5(c) → 4(r) → 4(r)
- Naive:    5(o) → 5(r) → 1(r) → 5(r) → 1(c) → 2(c) → 5(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [2] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [3, 4, 4] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [5, 5] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [4, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 5, Tour max: 5 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 2, Climax max: 5 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 20 — ES

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 3(r)
- Naive:    3(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 3] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 21 — HE

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 4(r)
- Naive:    4(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 22 — EN

- Gradient: 2(o) → 3(r) → 4(r) → 4(r) → 5(c) → 5(c) → 4(r) → 4(r)
- Naive:    5(o) → 5(r) → 1(r) → 5(r) → 1(c) → 2(c) → 5(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [2] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [3, 4, 4] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [5, 5] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [4, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 5, Tour max: 5 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 2, Climax max: 5 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 23 — ES

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 3(r)
- Naive:    3(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 3] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 24 — HE

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 4(r)
- Naive:    4(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 25 — EN

- Gradient: 2(o) → 3(r) → 4(r) → 4(r) → 5(c) → 5(c) → 4(r) → 4(r)
- Naive:    5(o) → 5(r) → 1(r) → 5(r) → 1(c) → 2(c) → 5(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [2] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [3, 4, 4] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [5, 5] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [4, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 5, Tour max: 5 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 2, Climax max: 5 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 26 — ES

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 3(r)
- Naive:    3(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 3] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 27 — HE

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 4(r)
- Naive:    4(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 28 — EN

- Gradient: 2(o) → 3(r) → 4(r) → 4(r) → 5(c) → 5(c) → 4(r) → 4(r)
- Naive:    5(o) → 5(r) → 1(r) → 5(r) → 1(c) → 2(c) → 5(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [2] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [3, 4, 4] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [5, 5] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [4, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 5, Tour max: 5 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 2, Climax max: 5 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 29 — ES

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 3(r)
- Naive:    3(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 3] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |

### Cycle 30 — HE

- Gradient: 1(o) → 2(r) → 3(r) → 3(r) → 4(c) → 4(c) → 3(r) → 4(r)
- Naive:    4(o) → 3(r) → 1(r) → 3(r) → 1(c) → 1(c) → 3(r) → 1(r)
- Spike violations: 0 (naive: 2)
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| pa-01: Orientation stops are accessible (complexity 1-2) | PASS | Orientation scores: [1] |
| pa-02: Rising stops have moderate complexity (2-4) | PASS | Rising scores: [2, 3, 3] |
| pa-03: Climax stops have highest complexity (4-5) | PASS | Climax scores: [4, 4] |
| pa-04: Reflection stops have synthesis complexity (3-4) | PASS | Reflection scores: [3, 4] |
| cs-01: No complexity increase > +1 between consecutive stops | PASS | Max delta: 1, Violations: 0 |
| sc-01: All stops within phase-expected range | PASS | 8/8 within range |
| gs-01: Climax has highest or tied-highest complexity | PASS | Climax max: 4, Tour max: 4 |
| gs-02: Orientation lower than climax | PASS | Orientation max: 1, Climax max: 4 |
| ba-01: Optimized has fewer spike violations than naive | PASS | Optimized: 0, Naive: 2 |
| hf-01: HARD FAIL: No sudden complexity spikes without scaffolding | PASS | Zero spikes > +1 across 8 stops |
