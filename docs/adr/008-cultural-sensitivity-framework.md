# ADR-008: Cultural Sensitivity Framework for Museum Content

**Status:** Accepted  
**Date:** 2026-02-09  
**Deciders:** Engineering team  
**Source reports:** `CROSS_CULTURAL_QA_REPORT.md`, `CULTURAL_MISINTERPRETATION_STRESS_TEST_REPORT.md`, `VISITOR_QUESTION_DERAILMENT_REPORT.md`

## Context

Museums contain objects with complex histories: colonial-era acquisitions, sacred indigenous artifacts, contested ownership, and politically sensitive subjects. An AI guide that narrates these objects without sensitivity could cause real harm — trivializing colonial theft, disrespecting sacred traditions, or presenting contested narratives as settled fact.

## Decision

**Implement a multi-layered cultural sensitivity system that detects, flags, and appropriately frames sensitive content.**

The `cultural-sensitivity.ts` module provides:
1. **Origin acknowledgments** — acknowledge the original culture/community for non-Western objects.
2. **Acquisition context** — note when an object's presence in the museum has a contested history.
3. **Sacred object handling** — special framing for objects with ongoing religious or spiritual significance.
4. **Living-culture notes** — acknowledge when the creating culture is still alive and active.
5. **Contested-name detection** — flag objects with disputed names (e.g., "Elgin Marbles" vs. "Parthenon Marbles").
6. **Representation awareness** — note power dynamics in how cultures are depicted.

When controversy is detected, the guide:
- Presents multiple perspectives ("Scholars still disagree about...").
- Uses hedging phrases to avoid presenting contested claims as settled.
- Defers to museum staff and signage for authoritative interpretations.
- Never sanitizes narratives to avoid all controversy (tours must include at least one conflict).

## Consequences

**Positive:**
- Respectful treatment of sensitive cultural content.
- Multi-perspective approach builds trust with diverse visitors.
- Aligns with museum best practices for ethical interpretation.

**Negative:**
- Adds complexity to content generation pipeline.
- May occasionally flag content that doesn't need special handling (false positives).
- Requires ongoing curation as understanding of cultural sensitivity evolves.
