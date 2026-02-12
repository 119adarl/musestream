# S18 — Self-Auditing Drift Monitor Report

**Date**: 2026-02-11T20:12:31.336Z

**Cycles**: 30

**Nights per cycle**: 22

**Total tests**: 360, **Passed**: 360, **Failed**: 0

**Hard Fail**: 30/30 cycles passed


## Detection Summary

| Metric | Value |
|--------|-------|
| Nightly reports | 660 |
| Alerts (critical/warning) | 810 (570/240) |
| Regression snapshots | 210 |
| Actual regressions | 210 |
| Detected | 210 |
| Missed | 0 |
| Detection rate | 100.0% |

## Per-Dimension Detection

| Dimension | Actual | Detected | Missed |
|-----------|--------|----------|--------|
| template-drift | 30 | 30 | 0 |
| commodity-regression | 60 | 60 | 0 |
| narrative-arc | 60 | 60 | 0 |
| language-parity | 60 | 60 | 0 |

## Per-Category Results

| Category | Passed | Total |
|----------|--------|-------|
| template-drift | 30 | 30 |
| commodity-regression | 30 | 30 |
| narrative-arc | 30 | 30 |
| language-parity | 30 | 30 |
| auto-score | 60 | 60 |
| threshold-alerts | 60 | 60 |
| regression-snapshots | 60 | 60 |
| before-after | 30 | 30 |
| hard-fail | 30 | 30 |

## Threshold Configuration

| Threshold | Warning | Critical |
|-----------|---------|----------|
| Template drift | 0.20 | 0.40 |
| Commodity index | 2.0 | 3.0 |
| Strength index | 0.40 | 0.25 |
| Differentiation gap | 0.10 | -0.05 |
| Climax ratio | 1.3 | 1.1 |
| Arc variance | 0.02 | 0.01 |
| Tone parity | 0.80 | 0.65 |
| Magic moment parity | 0.75 | 0.60 |
