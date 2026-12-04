# Architecture Decision Records (ADRs)

This directory contains the key architectural decisions made during MuseStream's development, extracted from detailed analysis reports and formalized using the standard ADR format.

## What is an ADR?

An Architecture Decision Record captures a significant design decision along with its context and consequences. Each ADR follows the format: **Title, Status, Context, Decision, Consequences.**

For background on the ADR approach, see [Michael Nygard's original article](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).

## ADR Index

| # | Decision | Status | Summary |
|---|----------|--------|---------|
| [001](001-no-llm-at-runtime.md) | No LLM at Runtime | Accepted | All narration and Q&A uses deterministic templates, not LLM API calls. Eliminates hallucination, prompt injection, and unpredictable costs. |
| [002](002-neural-tts-only.md) | Neural TTS Only | Accepted | Browser/OS default voices are forbidden. Only cloud neural TTS (ElevenLabs, Edge TTS) is permitted. Fallback is text-only mode, never robotic voices. |
| [003](003-tiered-data-provenance.md) | Tiered Data Provenance | Accepted | 5-tier museum data classification (Full → Unknown) with strict refusal gates. System refuses rather than generating tours from insufficient data. |
| [004](004-refusal-first-philosophy.md) | Refusal-First Philosophy | Accepted | "I don't know" is a credibility signal, not a product failure. Honest refusals over best-effort fabrication. |
| [005](005-closed-data-model.md) | Closed Data Model | Accepted | No general web retrieval. Only pre-approved APIs and curated data. Zero risk of serving unreliable web content. |
| [006](006-ocr-only-scanning.md) | OCR-Only Scanning | Accepted | Artifact scanning uses OCR label reading, not computer vision. Zero-cost, zero-hallucination, works offline. |
| [007](007-narrative-arc-tour-structure.md) | Narrative Arc Tours | Accepted | Tours follow a story arc (hook → rising → climax → reflection) instead of flat stop-by-stop factual descriptions. |
| [008](008-cultural-sensitivity-framework.md) | Cultural Sensitivity | Accepted | Multi-layered sensitivity detection for colonial, sacred, contested, and culturally significant objects. |
| [009](009-invariant-enforced-build-gates.md) | Invariant Build Gates | Accepted | All 10 behavioral invariants enforced as build-time tests and a prebuild gate. No documentation-only rules. |
| [010](010-audio-first-narration-design.md) | Audio-First Design | Accepted | All narration designed for eyes-free listening. No visual gestures, cognitive load limits, mandatory breathing pauses. |
| [011](011-content-review-portal.md) | Content Review Portal | Accepted | Museum staff can review and approve AI-generated content before it reaches visitors. |
| [012](012-sqlite-to-postgresql.md) | SQLite → PostgreSQL | Accepted | Migrated to PostgreSQL 16 with PgBouncer pooling, native JSONB, and read replica support. |
| [013](013-localization-strategy.md) | Localization Strategy | Accepted | Invariant-safe phrase layers (disclaimers, transitions) separated from factual content translation. 26+ languages for phrases, 3 for full content. |
| [014](014-cold-start-pipeline.md) | Cold-Start Pipeline | Accepted | 7-stage sequential pipeline with strict sufficiency and quality gates. No optimization may bypass grounding checks. |

## How to Add a New ADR

1. Copy the template below.
2. Number it sequentially (e.g., `015-your-decision.md`).
3. Fill in all sections.
4. Add it to the index table above.
5. Set status to `Proposed` until the team reviews it.

### Template

```markdown
# ADR-NNN: Title

**Status:** Proposed | Accepted | Deprecated | Superseded by [ADR-XXX]
**Date:** YYYY-MM-DD
**Deciders:** Who made/approved this decision

## Context

What is the issue? Why does this decision need to be made?

## Decision

What is the change being proposed/adopted?

## Consequences

What are the positive and negative results of this decision?
```

## Source Material

These ADRs were extracted from detailed analysis reports originally stored at the repo root and in `reports/`. Those generated reports (the files named under "Source reports" in each ADR) are no longer on the default branch; they remain in the git history under `docs/archive/reports/`.
