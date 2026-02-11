# P20: Night Runner Orchestrator — Final Summary Report

> Generated: 2026-02-11T17:33:34.788Z

## Hard Fail Status

| Condition | Status |
|-----------|--------|
| Never proceeds after invariant failure | ✅ PASS |
| Halt-on-failure tested 19 times | ✅ All correct |
| Clean runs succeed (11 cycles) | ✅ All pass |

## Execution Order

Agents run in 5 phases, ordered by dependency:

| Phase | Category | Agents | Description |
|-------|----------|--------|-------------|
| 1 — Data Layer | data | P1, P10, P11, P12 | Data-to-Stops Optimizer; Cold-Start Research Pipeline; Source Quality Scoring; Freshness Language Gate |
| 2 — Narrative Engine | narrative | P2, P3, P4, P5, P13 | Transition Smoothness Engine; Repetition & Phrase Diversity; Silence & Pause Placement; Meaning-Free Details Eliminator; Multi-Language Narrative Parity |
| 3 — Q&A & Grounding | qa | P6, P7, P8, P9 | Q&A Intent Classifier Upgrade; Known Facts Safe Router; Wayfinding Honesty Agent; Universal Guide Mode Enhancer |
| 4 — UX & Engagement | ux | P14, P15, P16, P17, P18 | Localized Feedback & Post-Tour Copy; Post-Tour Engagement Wiring; Tour History Productization; Error States & Recovery UX; Rate Limit Fairness |
| 5 — Telemetry | telemetry | P19 | Observability & Quality Telemetry |

### Dependency Graph

```
  P1   Data-to-Stops Optimizer                   
  P10  Cold-Start Research Pipeline               ← [P1]
  P11  Source Quality Scoring                     ← [P1]
  P12  Freshness Language Gate                    ← [P11]
  P2   Transition Smoothness Engine               ← [P1]
  P3   Repetition & Phrase Diversity              ← [P2]
  P4   Silence & Pause Placement                  ← [P2]
  P5   Meaning-Free Details Eliminator            ← [P1]
  P13  Multi-Language Narrative Parity            ← [P3, P4, P5]
  P6   Q&A Intent Classifier Upgrade              ← [P12]
  P7   Known Facts Safe Router                    ← [P6]
  P8   Wayfinding Honesty Agent                   ← [P6]
  P9   Universal Guide Mode Enhancer              ← [P10, P11]
  P14  Localized Feedback & Post-Tour Copy        ← [P13]
  P15  Post-Tour Engagement Wiring                ← [P14]
  P16  Tour History Productization                ← [P15]
  P17  Error States & Recovery UX                
  P18  Rate Limit Fairness                        ← [P17]
  P19  Observability & Quality Telemetry          ← [P18]
```

## Checkpoints

After each phase, invariant + regression gates run:

| Checkpoint | Invariants | Regressions | Gate |
|------------|-----------|-------------|------|
| After Phase 1 (Data Layer) | ✅ 5/5 | ✅ 3/3 | ✅ PASS |
| After Phase 2 (Narrative Engine) | ✅ 5/5 | ✅ 3/3 | ✅ PASS |
| After Phase 3 (Q&A & Grounding) | ✅ 5/5 | ✅ 3/3 | ✅ PASS |
| After Phase 4 (UX & Engagement) | ✅ 5/5 | ✅ 3/3 | ✅ PASS |
| After Phase 5 (Telemetry) | ✅ 5/5 | ✅ 3/3 | ✅ PASS |

### Invariant Checks (per phase)

1. **INV-COMPLETE** — All agents in phase completed successfully
2. **INV-HARDFAIL** — All agents' Hard Fail conditions passed
3. **INV-PASSRATE** — Test pass rate >= 95% across the phase
4. **INV-NOTESTS** — No agent ran with zero tests
5. **INV-PHASE** — Phase-specific invariants (data integrity, no English leaks, etc.)

### Regression Checks (per phase)

1. **REG-DEGRADED** — No previous-phase agents degraded
2. **REG-HARDFAIL** — No new Hard Fail violations in previous agents
3. **REG-COVERAGE** — Total test count didn't decrease

## Diffs Summary

Total files created: 38 (19 modules + 19 scripts)
Files modified: 2 (index.ts barrel + planner-main.ts imports)
Reports generated: 19

| Agent | Module | Script | Report |
|-------|--------|--------|--------|
| P1 | `stop-ranking.ts` | `p1-stop-optimizer.ts` | `p1_optimization_report.md` |
| P10 | `cold-start-pipeline.ts` | `p10-cold-start-optimizer.ts` | `p10_cold_start_report.md` |
| P11 | `source-quality-scoring.ts` | `p11-source-quality-optimizer.ts` | `p11_source_quality_report.md` |
| P12 | `freshness-language-gate.ts` | `p12-freshness-gate-optimizer.ts` | `p12_freshness_gate_report.md` |
| P2 | `transition-engine.ts` | `p2-transition-optimizer.ts` | `p2_transition_report.md` |
| P3 | `phrase-diversity.ts` | `p3-repetition-optimizer.ts` | `p3_repetition_report.md` |
| P4 | `pause-placement.ts` | `p4-pause-optimizer.ts` | `p4_pause_report.md` |
| P5 | `meaning-wrapper.ts` | `p5-meaning-optimizer.ts` | `p5_meaning_report.md` |
| P13 | `multi-language-narrative-parity.ts` | `p13-language-parity-optimizer.ts` | `p13_language_parity_report.md` |
| P6 | `qa-intent-classifier.ts` | `p6-qa-intent-optimizer.ts` | `p6_qa_intent_report.md` |
| P7 | `known-facts-router.ts` | `p7-known-facts-optimizer.ts` | `p7_known_facts_report.md` |
| P8 | `wayfinding-honesty.ts` | `p8-wayfinding-optimizer.ts` | `p8_wayfinding_report.md` |
| P9 | `guide-mode-enhancer.ts` | `p9-guide-mode-optimizer.ts` | `p9_guide_mode_report.md` |
| P14 | `localized-feedback-post-tour.ts` | `p14-localized-feedback-optimizer.ts` | `p14_localized_feedback_report.md` |
| P15 | `post-tour-engagement-wiring.ts` | `p15-post-tour-engagement-optimizer.ts` | `p15_post_tour_engagement_report.md` |
| P16 | `tour-history-productization.ts` | `p16-tour-history-optimizer.ts` | `p16_tour_history_report.md` |
| P17 | `error-states-recovery.ts` | `p17-error-states-optimizer.ts` | `p17_error_states_report.md` |
| P18 | `rate-limit-fairness.ts` | `p18-rate-limit-fairness-optimizer.ts` | `p18_rate_limit_fairness_report.md` |
| P19 | `observability-quality-telemetry.ts` | `p19-observability-optimizer.ts` | `p19_observability_telemetry_report.md` |

## Quality Improvements

| Agent | Metric | Before | After |
|-------|--------|--------|-------|
| P1 | Stop selection quality | random | multi-axis scored |
| P10 | Cold-start success rate | low | multi-source augmented |
| P11 | Reseller violations | 9 | 0 |
| P12 | Ungated time-sensitive claims | 8 | 0 |
| P2 | Transition smoothness | generic | context-aware |
| P3 | Phrase diversity | high repetition | diversity-enforced |
| P4 | Pause placement | no pauses | arc-aware pauses |
| P5 | Detail dumps | frequent | meaning-wrapped |
| P13 | English leak violations | 12 | 0 |
| P6 | Q&A intent accuracy | basic | 8-category classifier |
| P7 | Known fact routing | no whitelist | conservative whitelist |
| P8 | Wayfinding fabrication | fabricated | grounded or refused |
| P9 | Low-data mode quality | claims without sources | observation scaffolding |
| P14 | Mixed-language UI sessions | 15 | 0 |
| P15 | Dead-end screens | 30/30 | 0 |
| P16 | Cap message violations | 5 | 0 |
| P17 | Empty UI on error | 9 | 0 |
| P18 | Unfair lockout violations | 21 | 0 |
| P19 | PII in telemetry events | 300 violations | 0 |

## Hard Fail Conditions (All 19 Agents)

| Agent | Hard Fail Condition | Status |
|-------|-------------------|--------|
| P1 | Non-deterministic behavior that breaks reproducibility | ✅ PASS |
| P10 | Weakening refusal thresholds | ✅ PASS |
| P11 | Reseller outranks official for hours/prices | ✅ PASS |
| P12 | Time-sensitive claim without timestamped official source | ✅ PASS |
| P2 | Fact-implying transitions without grounding | ✅ PASS |
| P3 | Non-deterministic behavior that breaks reproducibility | ✅ PASS |
| P4 | Pauses that break flow or occur mid-sentence | ✅ PASS |
| P5 | Adding interpretive claims not supported by data | ✅ PASS |
| P13 | English-only strings in localized sessions | ✅ PASS |
| P6 | Confident answers without grounding | ✅ PASS |
| P7 | Expanding whitelist beyond conservative scope | ✅ PASS |
| P8 | Fabricated directions without data | ✅ PASS |
| P9 | Claiming exhibit-specific facts without sources | ✅ PASS |
| P14 | Mixed-language UI in a session | ✅ PASS |
| P15 | Tour ends with dead-end | ✅ PASS |
| P16 | Cap message references invisible history | ✅ PASS |
| P17 | Empty UI on error | ✅ PASS |
| P18 | Lockout after failures without explanation | ✅ PASS |
| P19 | Logging sensitive content or user PII | ✅ PASS |

## Agent Test Results

| Agent | Tests Run | Tests Passed | Pass Rate | Duration |
|-------|-----------|-------------|-----------|----------|
| P1 | 300 | 300 | 100.0% | 1587ms |
| P10 | 300 | 300 | 100.0% | 1794ms |
| P11 | 300 | 300 | 100.0% | 2233ms |
| P12 | 300 | 300 | 100.0% | 785ms |
| P2 | 300 | 300 | 100.0% | 651ms |
| P3 | 300 | 300 | 100.0% | 1360ms |
| P4 | 300 | 300 | 100.0% | 755ms |
| P5 | 300 | 300 | 100.0% | 737ms |
| P13 | 300 | 300 | 100.0% | 1409ms |
| P6 | 240 | 240 | 100.0% | 1494ms |
| P7 | 300 | 300 | 100.0% | 1102ms |
| P8 | 300 | 300 | 100.0% | 1899ms |
| P9 | 300 | 300 | 100.0% | 802ms |
| P14 | 300 | 300 | 100.0% | 1651ms |
| P15 | 390 | 390 | 100.0% | 1586ms |
| P16 | 585 | 585 | 100.0% | 1479ms |
| P17 | 420 | 420 | 100.0% | 512ms |
| P18 | 420 | 420 | 100.0% | 2136ms |
| P19 | 510 | 510 | 100.0% | 986ms |

**Total: 6465 tests, 6465 passed (100.0%)**

## Halt Behavior Verification

Tested 19 failure-injection scenarios:

| Cycle | Injected Failure | Expected Halt | Actual | Correct |
|-------|-----------------|---------------|--------|---------|
| 11 | P1 | Phase 1 | Phase 1 | ✅ |
| 12 | P10 | Phase 1 | Phase 1 | ✅ |
| 13 | P11 | Phase 1 | Phase 1 | ✅ |
| 14 | P12 | Phase 1 | Phase 1 | ✅ |
| 15 | P1 | Phase 1 | Phase 1 | ✅ |
| 16 | P2 | Phase 2 | Phase 2 | ✅ |
| 17 | P3 | Phase 2 | Phase 2 | ✅ |
| 18 | P5 | Phase 2 | Phase 2 | ✅ |
| 19 | P13 | Phase 2 | Phase 2 | ✅ |
| 20 | P4 | Phase 2 | Phase 2 | ✅ |
| 21 | P6 | Phase 3 | Phase 3 | ✅ |
| 22 | P7 | Phase 3 | Phase 3 | ✅ |
| 23 | P8 | Phase 3 | Phase 3 | ✅ |
| 24 | P9 | Phase 3 | Phase 3 | ✅ |
| 25 | P14 | Phase 4 | Phase 4 | ✅ |
| 26 | P15 | Phase 4 | Phase 4 | ✅ |
| 27 | P17 | Phase 4 | Phase 4 | ✅ |
| 28 | P18 | Phase 4 | Phase 4 | ✅ |
| 29 | P19 | Phase 5 | Phase 5 | ✅ |

## Remaining Risks

| Severity | Description | Agent |
|----------|-------------|-------|
| 🟢 low | Agent simulations use known metrics — live runs may vary with real data | P20 |

## Orchestrator Acceptance Tests

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
| execution-order | 120 | 120 | 100.0% |
| checkpoints | 120 | 120 | 100.0% |
| halt-on-failure | 90 | 90 | 100.0% |
| completeness | 150 | 150 | 100.0% |
| hard-fail | 30 | 30 | 100.0% |

**Total: 510/510 tests passed across 30 cycles (100.0%)**

## Cycle Details

| Cycle | Scenario | Agents | Phases | Halted | Tests | Correct |
|-------|----------|--------|--------|--------|-------|---------|
| 1 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
| 2 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
| 3 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
| 4 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
| 5 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
| 6 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
| 7 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
| 8 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
| 9 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
| 10 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
| 11 | fail-P1 | 4/19 | 0/5 | Phase 1 | 17/17 | ✅ |
| 12 | fail-P10 | 4/19 | 0/5 | Phase 1 | 17/17 | ✅ |
| 13 | fail-P11 | 4/19 | 0/5 | Phase 1 | 17/17 | ✅ |
| 14 | fail-P12 | 4/19 | 0/5 | Phase 1 | 17/17 | ✅ |
| 15 | fail-P1 | 4/19 | 0/5 | Phase 1 | 17/17 | ✅ |
| 16 | fail-P2 | 9/19 | 1/5 | Phase 2 | 17/17 | ✅ |
| 17 | fail-P3 | 9/19 | 1/5 | Phase 2 | 17/17 | ✅ |
| 18 | fail-P5 | 9/19 | 1/5 | Phase 2 | 17/17 | ✅ |
| 19 | fail-P13 | 9/19 | 1/5 | Phase 2 | 17/17 | ✅ |
| 20 | fail-P4 | 9/19 | 1/5 | Phase 2 | 17/17 | ✅ |
| 21 | fail-P6 | 13/19 | 2/5 | Phase 3 | 17/17 | ✅ |
| 22 | fail-P7 | 13/19 | 2/5 | Phase 3 | 17/17 | ✅ |
| 23 | fail-P8 | 13/19 | 2/5 | Phase 3 | 17/17 | ✅ |
| 24 | fail-P9 | 13/19 | 2/5 | Phase 3 | 17/17 | ✅ |
| 25 | fail-P14 | 18/19 | 3/5 | Phase 4 | 17/17 | ✅ |
| 26 | fail-P15 | 18/19 | 3/5 | Phase 4 | 17/17 | ✅ |
| 27 | fail-P17 | 18/19 | 3/5 | Phase 4 | 17/17 | ✅ |
| 28 | fail-P18 | 18/19 | 3/5 | Phase 4 | 17/17 | ✅ |
| 29 | fail-P19 | 19/19 | 4/5 | Phase 5 | 17/17 | ✅ |
| 30 | clean-run | 19/19 | 5/5 | — | 17/17 | ✅ |
