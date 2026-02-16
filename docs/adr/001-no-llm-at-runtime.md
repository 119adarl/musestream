# ADR-001: No LLM API Calls at Runtime

**Status:** Accepted  
**Date:** 2026-02-09  
**Deciders:** Engineering team  
**Source reports:** `INVARIANT_ENFORCEMENT_REPORT.md`, `LLM_REDTEAM_REPORT.md`

## Context

AI-powered museum guides typically rely on Large Language Models (ChatGPT, Claude, Gemini) at runtime to generate narration and answer visitor questions. This introduces risks:

- **Hallucination:** LLMs can fabricate dates, artist biographies, and artwork attributions.
- **Latency:** API round-trips of 2–10 seconds disrupt the flow of a walking tour.
- **Cost:** Per-token pricing makes cost unpredictable and scales linearly with users.
- **Prompt injection:** Visitors could manipulate the system via crafted questions.
- **Availability:** Third-party API outages would break the core product.

## Decision

**All tour narration, Q&A responses, and spoken scripts are generated using deterministic template-based systems with keyword matching.** No LLM API calls occur during a visitor's active tour session.

Specifically:
- Tour narration is assembled from pre-written template components filled with database facts.
- Q&A uses keyword classification (regex patterns) to route questions to pre-written response templates.
- The only "AI" in the runtime path is TTS (text-to-speech), which synthesizes pre-written text.

This is enforced by:
- A build-time invariant test that scans all `src/` files for LLM SDK imports (OpenAI, Anthropic, Google AI, Groq, Together).
- A prebuild gate that blocks deployment if any LLM import is found.
- 50+ automated assertions in `tests/invariants.test.ts`.

## Consequences

**Positive:**
- Zero hallucination risk — the system can only output pre-written text grounded in verified data.
- Prompt injection is structurally impossible — there is no prompt to inject into.
- Predictable cost — no per-token charges at runtime.
- Sub-100ms response times for Q&A.
- Works offline after initial tour download.

**Negative:**
- Q&A is limited to pre-defined response categories — novel questions get generic fallback answers.
- Adding new response types requires code changes, not prompt tuning.
- The system cannot engage in open-ended conversation about art.
- Tour content variety is bounded by template pool size.

**Trade-off accepted:** We sacrifice conversational flexibility for absolute factual reliability — the right trade for a museum context where trust is paramount.
