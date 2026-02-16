# S36 Cross-Museum Continuity Engine — Optimization Report

## Overview

Agent S36 enhances cross-museum thematic callbacks, progressive intellectual arcs across institutions, long-horizon visitor journey continuity, and concept evolution tracking across geography.

**Hard Fail Condition**: Claiming cross-museum thematic linkage without grounded shared metadata.

---

## Architecture

### Four Museum Sequences
| ID | Name | Category | Museums |
|----|------|----------|---------|
| seq-west-canon | Met → Louvre | Western canonical | met, louvre |
| seq-euro-counter | Prado → Rijksmuseum | European counterparts | prado, rijks |
| seq-west-nonwest | Western → Non-Western | Western to Non-Western | met, louvre, british-museum |
| seq-ren-modern | Renaissance → Modern | Renaissance to Modern | uffizi, rijks |

### Four Enhancement Axes

1. **Cross-Museum Thematic Callbacks** — References to previously seen themes/techniques/periods when encountering new exhibits at subsequent museums. Each callback requires >= 1 grounded `SharedMetadataField` (reusing S32 interface).

2. **Progressive Intellectual Arcs** — Complexity scoring per museum based on technique count, theme diversity, and period depth, with progressive scaling so later museums in a sequence build on earlier foundations.

3. **Long-Horizon Journey Threads** — Narrative threads (techniques, themes) that span 2+ museums in a sequence, maintaining continuity across the full visitor journey.

4. **Concept Evolution Tracking** — Tracks how techniques, themes, and periods appear across different museums/geographies, marking cross-museum evolutions where a concept is seen in 2+ institutions.

### Integration
- **S17/S22 Knowledge Graph**: Cross-museum link logic replicated via `computeSharedMetadata()` — same entity types (artist, period, movement, material, theme), same grounding validation
- **S19 Concept Mastery**: Concept evolution tracking mirrors mastery progression — concepts are tracked across museums with cultural context notes
- **S32 Learning Transfer**: `SharedMetadataField` interface directly reused for callback grounding; `AnalogizedExhibit` type imported; same exhibit database (18 exhibits across 6 museums)

### Grounding Validation
- Every thematic callback is validated against shared metadata fields
- Shared metadata computed across 6 dimensions: period, medium, technique, theme, artist, culture
- Match types: exact (identical values) and partial (substring/family match)
- Callbacks with 0 shared fields are flagged as `UngroundedLinkageViolation`

---

## 30-Cycle Results

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Languages | EN, ES, HE (10 each) |
| Total tests | 510 |
| Tests passed | 510 |
| Tests failed | 0 |
| Pass rate | 100.0% |
| Hard Fail violations | 0 |
| Sequences per cycle | 4 |

### Per-Cycle Metrics (consistent across all 30 cycles)
| Metric | Value |
|--------|-------|
| Thematic callbacks | 48 |
| Grounded callbacks | 48 (100%) |
| Journey threads | 22 |
| Long-horizon threads | 22 (100%) |
| Cross-museum concept evolutions | 26 |
| Progressive arcs | 3/4 (75%) |
| Violations | 0 |

---

## Test Matrix (all 17 tests × 30 cycles)

| ID | Name | Result |
|----|------|--------|
| tc-01 | Thematic callbacks generated for every sequence | ALL PASS |
| tc-02 | All callbacks are grounded (>= 1 shared metadata field) | ALL PASS |
| tc-03 | Callbacks cover technique, theme, and period categories | ALL PASS |
| tc-04 | Avg shared metadata per callback >= 1.5 | ALL PASS |
| ia-01 | Intellectual arcs computed for every sequence | ALL PASS |
| ia-02 | Majority of arcs are progressive (non-decreasing complexity) | ALL PASS |
| jc-01 | Journey threads generated for every sequence | ALL PASS |
| jc-02 | Long-horizon threads (spanning 2+ museums) > 50% of total | ALL PASS |
| jc-03 | All journey threads are long-horizon (by construction) | ALL PASS |
| ce-01 | Concept evolutions tracked for every sequence | ALL PASS |
| ce-02 | Cross-museum concept evolutions exist (concept in 2+ museums) | ALL PASS |
| ce-03 | Cross-museum evolutions cover technique, theme, and period categories | ALL PASS |
| ig-01 | Shared metadata uses S32 SharedMetadataField interface | ALL PASS |
| ig-02 | Callback grounding mirrors S17 cross-museum link logic | ALL PASS |
| ba-01 | Optimized produces callbacks, naive produces zero | ALL PASS |
| ba-02 | Optimized produces journey threads, naive produces zero | ALL PASS |
| hf-01 | HARD FAIL: No cross-museum thematic linkage without grounded shared metadata | ALL PASS |

---

## Hard Fail Analysis

**Condition**: Claiming cross-museum thematic linkage without grounded shared metadata — any thematic callback with 0 shared metadata fields.

**Result**: **ZERO violations** across 1,440 thematic callbacks (30 cycles × 48 callbacks).

**Enforcement mechanism**: The `computeSharedMetadata()` function validates all 6 metadata dimensions (period, medium, technique, theme, artist, culture). The `detectUngroundedLinkages()` function checks every callback's `isGrounded` flag. Only callbacks with >= 1 shared metadata field are generated by `generateCallbacksForSequence()`, which skips exhibit pairs with 0 shared fields entirely.

---

## Debugging History

No failures encountered — all 510 tests passed on the first run.

---

## Files

| File | Purpose |
|------|---------|
| `src/lib/planner/cross-museum-continuity-engine.ts` | Core engine: sequences, callbacks, arcs, threads, evolutions, tests |
| `scripts/s36-cross-museum-continuity-optimizer.ts` | 30-cycle optimizer runner |
| `src/lib/planner/index.ts` | Barrel export (updated) |
| `src/lib/planner/planner-main.ts` | Main planner imports (updated) |
