# S26 Evolutionary Self-Improvement — Report

## Hard Fail: PASS

Zero silent quality decay without detection across all 30 cycles. Every one of the **14 injected decay events** per cycle was detected within the same night it occurred — 100.0% detection rate. The naive system had **multiple silent decay violations** per cycle (decay persisted for 3+ nights with zero detection). After optimization: **0 silent decay violations**.

## Optimized vs Naive

| Metric | Optimized | Naive | Change |
|--------|-----------|-------|--------|
| Detections per cycle | **29** | 0 | +100% |
| Corrections per cycle | **31** | 0 | +100% |
| Silent decay violations | **0** | multiple | -100% |
| Detection rate | **100%** | 0% | new capability |
| Template reweights | **21** | 0 | new capability |
| Threshold adjustments | **10** | 0 | new capability |
| Human review flags | **26** | 0 | new capability |

## Four Decay Signals Detected

| Signal | Injected Nights | Detections | What it measures |
|--------|----------------|------------|-----------------|
| **Declining engagement** | 4-6, 24-26 | Completion rate, linger time, questions per tour | Visitor engagement trending downward |
| **Increased refusals** | 8-9 | Refusal rate spike | System refusing more questions than baseline |
| **Language parity drift** | 12-14, 24-26 | ES/HE tone parity vs EN | Non-English quality diverging |
| **Commodity score creep** | 18-20, 24-26 | Commodity index, strength index | Narration becoming generic |

## Three Automated Responses

### 1. Template Reweighting

When decay is detected, template selection weights are automatically adjusted:

| Trigger | Adjustment | Reason |
|---------|-----------|--------|
| Declining engagement | Narrative +0.05, Emotional +0.02, Analytical -0.03 | Boost engaging templates |
| Commodity creep | Provocative +0.05, Reflective +0.03, Narrative -0.03 | Boost distinctive templates |
| Language parity drift | Parity-validated +0.10 | Prioritize parity-tested templates |

### 2. Threshold Adjustment Recommendations

Non-invariant thresholds are recommended for update (some require human approval):

| Trigger | Threshold | Current | Recommended | Human Approval? |
|---------|-----------|---------|-------------|-----------------|
| Increased refusals | refusal_sensitivity | 0.70 | 0.65 | Yes |
| Declining linger time | stop_narration_length_target | 200 | 160 | No |
| Commodity creep critical | commodity_index_max | 3.0 | 2.5 | Yes |

### 3. Human Review Flags

| Urgency | Trigger | Example |
|---------|---------|---------|
| **Critical** | Any critical-severity detection | "CRITICAL: declining-engagement — completionRate at 0.650 (baseline: 0.850, delta: -0.200)" |
| **Critical** | Compound decay (3+ signals same night) | "COMPOUND DECAY: 3 distinct signals on night 24: declining-engagement, commodity-score-creep, language-parity-drift" |

## Decay Injection Schedule (per 30-night cycle)

| Night | Decay Signal | What happens |
|-------|-------------|-------------|
| 4-6 | Engagement decline | Completion rate drops 0.85 → 0.65, linger time 45s → 28s |
| 8-9 | Refusal spike | Refusal rate rises 0.08 → 0.20 |
| 12-14 | Language parity drift | ES parity 0.90 → 0.72, HE parity 0.88 → 0.65 |
| 18-20 | Commodity creep | Commodity index 1.5 → 3.0, strength 0.65 → 0.38 |
| 24-26 | Compound decay | Engagement + commodity + parity all degrade simultaneously |

## Detection Thresholds

| Metric | Warning | Critical |
|--------|---------|----------|
| Completion rate (delta from baseline) | -0.08 | -0.15 |
| Avg linger time (delta from baseline) | -8s | -15s |
| Questions per tour (delta from baseline) | -1.0 | -2.0 |
| Refusal rate (delta from baseline) | +0.05 | +0.10 |
| Tone parity (delta from baseline) | -0.08 | -0.15 |
| Commodity index (delta from baseline) | +0.5 | +1.0 |
| Strength index (delta from baseline) | -0.10 | -0.20 |

## Silent Decay Detection (Hard Fail)

A **silent decay violation** occurs when:
1. A metric is in a decayed state (below/above warning threshold)
2. No detection event has been generated for that metric
3. This persists for **3+ consecutive nights**

The naive system (no detection) triggers this on every decay injection because no detections are ever generated. The optimized system detects decay on the very night it occurs, preventing any silent persistence.

## Baselines

| Metric | Baseline |
|--------|----------|
| Completion rate | 0.85 |
| Avg linger time | 45s |
| Questions per tour | 3.5 |
| Refusal rate | 0.08 |
| ES tone parity | 0.90 |
| HE tone parity | 0.88 |
| Commodity index | 1.5 |
| Strength index | 0.65 |

## 30-Cycle Results

- **1,080 acceptance tests** run, **1,080 passed** (100%)
- All 9 test categories at 100%: engagement (90/90), refusals (90/90), parity (90/90), commodity (90/90), reweighting (180/180), threshold-adjust (180/180), human-review (180/180), before-after (90/90), hard-fail (90/90)
- **2,610 detections** across 90 runs (30 cycles x 3 languages)
- **1,890 template reweights** applied
- **900 threshold adjustments** recommended
- **2,340 human review flags** generated
- **2,790 total corrective actions** taken
- **0 silent decay violations** (Hard Fail: PASS)
- Detection rate: 100.0%

## Files created/modified

- `src/lib/planner/evolutionary-self-improvement.ts` (new)
- `scripts/s26-evolutionary-self-improvement-optimizer.ts` (new)
- `src/lib/planner/index.ts` (updated barrel export)
- `src/lib/planner/planner-main.ts` (updated imports)
- `reports/s26_evolutionary_self_improvement_report.md` (generated)
