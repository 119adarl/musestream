# ADR-007: Narrative Arc Tour Structure

**Status:** Accepted  
**Date:** 2026-02-10  
**Deciders:** Engineering team  
**Source reports:** `MEANING_AND_VALUE_REPORT.md`, `DEEP_CRITIQUE_REPORT.md`, `COMPARATIVE_QA_REPORT.md`, `HUMAN_SIMULATION_QA_REPORT.md`

## Context

Traditional audio guides treat each artwork as an isolated stop — a flat list of facts with no connection between stops. Visitors often describe these as "Wikipedia on headphones." Our competitive analysis found this is the single biggest differentiator opportunity: a tour that tells a *story* across all stops.

## Decision

**Every tour is organized around a narrative arc with a central thematic question, paced across 6–12 stops with intentional emotional progression.**

Structure:
- **Early stops (first 25%):** Short, accessible, inviting. Build comfort. No heavy information.
- **Middle stops (25%–75%):** Deeper, more complex. Rich stories, detailed observations.
- **Late stops (final 25%):** Reflective, connective. Tie themes together.

Each tour has:
1. A **central question** (e.g., "What connects us across centuries and cultures?").
2. A **conflict or tension** — at least one scholarly disagreement or historical controversy.
3. An **intentional silence moment** — at least one "let's stop talking and just look" pause.
4. A **proper closing** — reflection + present-day connection + human thank-you.

Content generation follows a meaning-first structure per stop:
1. Why this matters (meaning).
2. Context (only what illuminates the meaning).
3. Facts (only those that pass the "So What?" test).

## Consequences

**Positive:**
- Visitors finish tours feeling they heard a story, not a collection of facts.
- Our primary competitive advantage over commercial audio guides.
- Silence moments and pacing prevent tour fatigue.
- Closing sequence provides emotional resolution.

**Negative:**
- More complex tour generation logic (narrative arc planning, pacing validation).
- Tours rejected if they don't meet arc requirements (flat pacing = generation failure).
- Requires more careful content writing than stop-by-stop factual descriptions.
