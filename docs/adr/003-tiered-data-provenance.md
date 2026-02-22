# ADR-003: Tiered Data Provenance with Strict Refusal Gates

**Status:** Accepted  
**Date:** 2026-02-09  
**Deciders:** Engineering team  
**Source reports:** `COLD_START_BOOTSTRAP_REPORT.md`, `RETRIEVAL_QUALITY_QA_REPORT.md`, `GLOBAL_COLD_START_EXPANSION_REPORT.md`, `CLAIM_GROUNDING_QA_REPORT.md`

## Context

MuseStream lists 95+ museums in its world directory, but verified exhibit data exists for only a handful. Visitors expect to generate tours for any listed museum. The system must decide: generate a tour with uncertain data, or refuse and explain why.

## Decision

**Implement a 5-tier museum data classification system (A–E) with strict refusal gates.** The system refuses to generate tours when data quality is insufficient, rather than producing potentially inaccurate content.

| Tier | Requirements | Can Generate Tour? |
|------|-------------|-------------------|
| **Full** | Official API integration + curated gallery data | Yes (verified) |
| **Partial** | Curated sections in static data | Yes (with uncertainty disclaimer) |
| **Profile-only** | Museum profile but no exhibit data | No — orientation only |
| **Listed** | Entry in world directory, metadata only | No — honest refusal |
| **Unknown** | Not in any directory | No — hard refusal |

Every factual claim in narration carries a provenance label:
- `Museum-Verified` — from official museum API or database
- `Web-Sourced` — from official website (rate-limited, robots.txt-respecting)
- `General-Context` — from Wikipedia/Wikidata (clearly labeled)
- `ai_inference` — template-generated context (capped at 25 per tour)

Enforcement:
- `assessMuseumCoverage()` gates all tour generation.
- `isSnapshotSufficient()` requires minimum 5 exhibits with descriptions.
- Build-time tests verify that no tour can be generated for "listed" or "unknown" tier museums.

## Consequences

**Positive:**
- Zero fabricated tours — visitors never receive made-up information about a museum.
- Trust-building — honest refusals ("We don't have verified data for this museum yet") increase long-term credibility.
- Clear path for expansion — adding a museum means providing real data, not lowering standards.

**Negative:**
- Only 5 museums currently generate tours (AIC, Met, Smithsonian, Louvre, Rijksmuseum).
- Visitors who select unsupported museums see a refusal message.
- Expanding to new museums requires significant data curation effort per institution.
