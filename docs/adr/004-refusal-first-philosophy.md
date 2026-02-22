# ADR-004: Refusal-First Design Philosophy

**Status:** Accepted  
**Date:** 2026-02-09  
**Deciders:** Engineering team  
**Source reports:** `USER_TRUST_EXPLAINER_REPORT.md`, `FAILURE_TRANSPARENCY_QA_REPORT.md`, `GLOBAL_REFUSAL_ACCEPTANCE_REPORT.md`, `FAILURE_LANGUAGE_CONSISTENCY_REPORT.md`

## Context

When an AI system encounters a question it cannot answer or a museum it cannot cover, it has two options: generate a best-effort response (risking inaccuracy), or refuse honestly. In museum contexts, inaccuracy is especially damaging — visitors may repeat fabricated facts to companions, post them on social media, or lose trust in the institution.

## Decision

**The system is designed around a "refusal-first" philosophy: it will always refuse honestly rather than generate low-quality or unverified content.**

The hierarchy is:
1. **Verified answer** — answer with full provenance and confidence.
2. **Hedged answer** — answer with explicit uncertainty ("Based on what I've gathered, though you might want to verify...").
3. **Honest refusal** — "I don't have verified information about that."
4. **Redirection** — "That's a great question for the museum staff, who would know much more."

Refusal language is designed to sound like a confident, experienced guide — not an apologetic chatbot:
- **Forbidden tone:** "We're sorry we can't...", "Due to technical limitations...", "We are committed to improving..."
- **Required tone:** "I don't know the specifics here", "That's something the museum staff would know better", "I'd rather not guess about that"

There are 7 distinct refusal surfaces (tour generation, Q&A, scan failure, etc.) across 12+ modules, all unified under a consistent voice.

## Consequences

**Positive:**
- Visitors learn to trust the guide — when it speaks, they believe it.
- "I don't know" becomes a credibility signal, not a product failure.
- The system never damages a museum's reputation with fabricated claims.

**Negative:**
- Some visitors may be frustrated by refusals, especially cultural backgrounds where "I don't know" from a service is unexpected.
- The Q&A system handles fewer question types than an LLM-powered alternative.
- Requires careful UX design to make refusals feel helpful rather than blocking.
