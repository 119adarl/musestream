# ADR-002: Neural TTS Only — Browser/OS Voices Forbidden

**Status:** Accepted  
**Date:** 2026-02-09  
**Deciders:** Engineering team  
**Source reports:** `AUDIO_COGNITIVE_LOAD_REPORT.md`, `AUDIO_ONLY_QA_REPORT.md`, `COMPARATIVE_QA_REPORT.md`

## Context

MuseStream is a voice-first product — visitors put on headphones and listen to a guide speak. The quality of the voice directly determines whether a visitor stays engaged or takes off their headphones. Browser-default `speechSynthesis` API voices (macOS Alex, Google TTS) sound robotic and lack the warmth, pacing, and emotional range needed for museum narration.

## Decision

**Only neural cloud-based TTS providers are permitted.** The `window.speechSynthesis` Web Speech API and all OS system voices are explicitly forbidden in production.

Approved providers:
1. **ElevenLabs** (primary) — highest naturalness, supports SSML-like pauses and continuity between clips.
2. **Edge TTS** (free tier) — Microsoft Neural voices, free, acceptable quality for standard tier.
3. Google Cloud TTS (WaveNet/Neural2), Azure Cognitive Services, Amazon Polly (Neural), OpenAI TTS — approved alternatives.

If neural TTS is unavailable (network failure, API outage):
- Display a clear error message.
- Offer text-only mode as an alternative.
- **Never** silently fall back to browser voices.

Enforcement: The build-time invariant scanner checks for `window.speechSynthesis` and `SpeechSynthesisUtterance` imports.

## Consequences

**Positive:**
- Human-like voice quality that keeps visitors engaged for 45–60 minute tours.
- Emotional range: the voice can sound warm, contemplative, excited — matching the narrative arc.
- Consistent experience across all devices and browsers.

**Negative:**
- Requires network connectivity for TTS (mitigated by pre-generating and caching the next 2 stops).
- Cost: ElevenLabs charges per character (~$0.002/stop). Mitigated by the tiered TTS system (free Edge TTS for standard, ElevenLabs for premium).
- No offline TTS fallback — text-only mode is the degraded experience.
