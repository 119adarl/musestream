# ADR-013: Localization Strategy — Phrase Layers Separated from Factual Content

**Status:** Accepted  
**Date:** 2026-02-10  
**Deciders:** Engineering team  
**Source reports:** `LOCALIZATION_EXPANSION_REPORT.md`, `LANGUAGE_EXPANSION_SAFETY_REPORT.md`

## Context

The system needs to support visitors in multiple languages. However, translating factual museum content (artwork descriptions, dates, artist biographies) carries different risks than translating operational phrases (disclaimers, transitions, uncertainty expressions). A mistranslated disclaimer could undermine trust; a mistranslated artwork description could spread misinformation.

## Decision

**Separate localization into two independent layers: invariant-safe phrase layers (safe to translate broadly) and factual content (requires per-museum curation).**

Layer 1: **Invariant-safe phrases** (operational/meta content):
- Disclaimers, uncertainty expressions, transitions, cultural sensitivity hedges.
- These carry tone and certainty level but zero factual claims.
- Safe to translate to any language — the only risks are tone and formality.
- 26 languages approved, 4 approved with conditions.

Layer 2: **Factual content** (museum-specific):
- Artwork descriptions, artist biographies, walking directions, gallery information.
- Must be curated per museum, per language.
- Currently full content in: English, Spanish, Hebrew.
- UI-only translations in: French, German, Chinese, Japanese, Arabic, and more.

Error messages have their own language layer (8 languages) — visitors get localized error UX even when full content isn't available in their language.

## Consequences

**Positive:**
- Quickly expand language support for system communication (disclaimers, transitions) without waiting for full content translation.
- Factual accuracy is never compromised by translation — each language tier has explicit coverage.
- Visitors get a consistent, localized experience for system interactions even if tour content is English-only.

**Negative:**
- Jarring experience when system phrases are in French but tour narration is in English.
- Maintaining multiple language layers increases complexity.
- "Approved with conditions" languages need cultural tone review before production use.
