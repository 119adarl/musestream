# ADR-014: Seven-Stage Cold-Start Pipeline for Tour Generation

**Status:** Accepted  
**Date:** 2026-02-10  
**Deciders:** Engineering team  
**Source reports:** `COLD_START_SPEED_OPTIMIZATION_REPORT.md`, `GLOBAL_COLD_START_EXPANSION_REPORT.md`, `CORE_PIPELINE_LIVENESS_REPORT.md`

## Context

When a visitor selects a museum they've never visited before, the system must assess data availability, refresh if needed, validate sufficiency, and generate a tour — all before the visitor loses patience. This "cold start" is the product's most critical performance path.

## Decision

**Implement a 7-stage sequential pipeline with strict gates between stages.** No stage can be skipped, and no optimization may bypass grounding or confidence gates.

| Stage | Function | Gate |
|-------|----------|------|
| 1. Coverage Assessment | `assessMuseumCoverage()` → tier classification | Must be "partial" or "full" to proceed |
| 2. Museum Data Refresh | `refreshMuseumData()` → sync + fetch | Last sync must be < 24 hours |
| 3. Data Sufficiency Check | `isSnapshotSufficient()` | Min 5 exhibits with descriptions, 1+ open gallery |
| 4. Exhibit Preparation | Convert to planner format | All exhibits must have provenance labels |
| 5. Tour Planning | `planTour()` → route with constraints | Min 6 stops, narrative arc required |
| 6. Narration Generation | Template-based script assembly | All claims grounded, humanity check passes |
| 7. Quality Gate | `tourQualityGate()` → pass/fail | Pacing, conflict, silence, closing all verified |

Optimization constraints:
- Stages 1-3 can be parallelized with previous data if < 24h old.
- Pre-computation: coverage assessment cached per museum.
- No optimization may bypass the sufficiency gate (Stage 3) or quality gate (Stage 7).

## Consequences

**Positive:**
- Reproducible, auditable tour generation — every tour passes through identical gates.
- Impossible to generate tours from insufficient data.
- Quality gate catches flat pacing, missing conflict, missing silence, and abrupt endings.
- Clear debugging — failures are traceable to a specific stage.

**Negative:**
- Cold starts take 3–8 seconds for uncached museums.
- The pipeline is sequential — failure at any stage blocks the entire generation.
- Adding new quality checks requires modifying the gate, not just the generator.
- The 6-stop minimum means small museums with < 6 notable objects cannot generate tours.
