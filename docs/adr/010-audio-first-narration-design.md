# ADR-010: Audio-First Narration Design

**Status:** Accepted  
**Date:** 2026-02-09  
**Deciders:** Engineering team  
**Source reports:** `AUDIO_ONLY_QA_REPORT.md`, `AUDIO_COGNITIVE_LOAD_REPORT.md`, `QA_HARDENING_REPORT.md`

## Context

MuseStream visitors typically have their phone in their pocket while listening to narration through headphones. All narration must work with eyes closed — "the screen is OFF, the phone is in the pocket, only ears." Early versions contained phrases like "See it there, to the right?" that are meaningless without visual reference.

## Decision

**All narration is designed for audio-only consumption first. Text is captions/support only.**

Design rules:
- **No visual gestures:** "See it there" → "On your left" (directional, not gestural).
- **No visual pronouns:** "Look at this" → "[Title], by [Artist]" (name the object explicitly).
- **Arrivals are timing commands:** "Stand here with me" → "Okay, stop. We're at the next one."
- **Walking directions use spatial language:** "It's nearby" → "A few steps forward, same wall."

Cognitive load limits (per audio segment):
- Max sentence length: 20 words (spoken comprehension degrades beyond this).
- Proper nouns per sentence: max 3 (working memory limit ~7±2 items).
- Mandatory breathing pauses between conceptually different ideas.
- Silence moments (5–10 seconds) to prevent tour fatigue.

Text is joined with `"... "` separators (breathing pauses), not spaces (wall-of-sound).

## Consequences

**Positive:**
- Tours work in pocket mode — no screen required.
- Reduces cognitive load for all visitors.
- Accessibility: works for visually impaired visitors.
- Natural pacing that feels like a human guide.

**Negative:**
- Narration text is longer (explicit names instead of pronouns).
- Cannot use visual illustrations or interactive elements in the primary experience.
- Some spatial instructions are less precise without visual confirmation.
