# S14: Concurrency & Performance Stress — Optimization Report

**Date**: 2026-02-11
**Cycles**: 30
**Concurrent sessions**: 30
**Total sessions**: 900
**Languages**: EN, ES, HE

## Hard Fail

**PASS** — Zero invariant violations under concurrency across all 30 cycles.

## Aggregate Metrics

| Metric | Optimized | Naive |
|--------|-----------|-------|
| Latency P50 | 32.9ms | 32.8ms |
| Latency P95 | 38.8ms | 38.8ms |
| Latency P99 | 39.7ms | 40.1ms |
| Quality Gate Throughput | 97.9% | 98.3% |
| Telemetry Overhead | 0.0% | 0.0% |
| Rate Limit Fairness | 0.711 | 0.500 |
| Cache Hit Rate | 86.7% | 0% |
| Debounce Rate | 33.3% | 0% |
| Total Violations | 0 | 111 |
| Tests Passed | 390/390 | — |
| Hard Fail | 30/30 | — |

## Violations by Type

| Type | Optimized | Naive |
|------|-----------|-------|
| event-loss | 0 | 0 |
| state-corruption | 0 | 0 |
| rate-limit-bypass | 0 | 0 |
| quality-gate-skip | 0 | 111 |
| double-serve | 0 | 0 |
| starvation | 0 | 0 |
| ordering-violation | 0 | 0 |
| debounce-failure | 0 | 0 |

## Per-Cycle Results

| Cycle | Lang | P50 | P95 | QG% | Telem% | Fair | Cache% | Debounce% | Violations | Hard Fail |
|-------|------|-----|-----|-----|--------|------|--------|-----------|------------|-----------|
| 1 | EN | 34.3 | 40.4 | 97 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 2 | ES | 33.5 | 38.0 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 3 | HE | 33.1 | 36.8 | 99 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 4 | EN | 33.3 | 39.5 | 97 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 5 | ES | 35.1 | 41.1 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 6 | HE | 31.1 | 41.3 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 7 | EN | 32.7 | 39.4 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 8 | ES | 33.6 | 37.7 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 9 | HE | 32.6 | 38.6 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 10 | EN | 32.9 | 38.0 | 99 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 11 | ES | 34.4 | 40.9 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 12 | HE | 32.8 | 40.3 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 13 | EN | 32.5 | 39.7 | 99 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 14 | ES | 33.0 | 39.0 | 99 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 15 | HE | 33.4 | 37.6 | 99 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 16 | EN | 31.2 | 37.6 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 17 | ES | 31.4 | 37.4 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 18 | HE | 33.8 | 37.5 | 96 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 19 | EN | 31.2 | 38.3 | 97 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 20 | ES | 33.1 | 39.0 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 21 | HE | 31.4 | 38.9 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 22 | EN | 32.9 | 38.3 | 99 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 23 | ES | 33.0 | 39.1 | 97 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 24 | HE | 32.2 | 39.7 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 25 | EN | 31.9 | 36.0 | 96 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 26 | ES | 30.9 | 36.1 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 27 | HE | 33.1 | 38.1 | 97 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 28 | EN | 33.7 | 38.9 | 99 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 29 | ES | 35.1 | 39.9 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
| 30 | HE | 34.4 | 39.8 | 98 | 0.0 | 0.711 | 87 | 33 | 0 | PASS |
