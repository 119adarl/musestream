# ADR-009: Invariant-Enforced Build Gates

**Status:** Accepted  
**Date:** 2026-02-10  
**Deciders:** Engineering team  
**Source reports:** `INVARIANT_ENFORCEMENT_REPORT.md`, `REGRESSION_IMMUNITY_REPORT.md`

## Context

The system has 10 locked behavioral invariants (no LLM at runtime, no fabrication, no browser TTS, etc.) that were initially only documented in markdown files. Documentation-only invariants are fragile — a well-meaning contributor can violate them without knowing they exist.

## Decision

**Every behavioral invariant is enforced as executable code: build-time static analysis tests and a prebuild gate that blocks deployment on violation.**

Implementation:
- **50 build-time assertions** in `tests/invariants.test.ts` — regex scans of all source files for forbidden patterns (LLM imports, browser TTS usage, fabrication templates, etc.).
- **9 runtime assertion functions** in `src/lib/invariants.ts` — called at critical points to verify invariants at execution time.
- **51 regression tests** in `tests/regressions.test.ts` — one test per previously-fixed bug, preventing reintroduction.
- **Prebuild gate** in `package.json` — runs invariant tests before every build; blocks deploy on failure.

The principle: **if it's important enough to write in a document, it's important enough to enforce in code.**

## Consequences

**Positive:**
- Zero invariants exist only as documentation — all are code-enforced.
- New contributors cannot accidentally violate architectural rules.
- Previously-fixed bugs cannot be silently reintroduced.
- CI catches violations before they reach production.

**Negative:**
- Build times increase slightly (invariant scan adds ~2 seconds).
- Adding a new LLM integration (if ever needed) requires explicitly updating the invariant tests.
- Some invariant tests are pattern-based (regex) and could have false positives.
