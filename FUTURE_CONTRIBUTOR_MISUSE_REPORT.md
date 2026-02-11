# Future Contributor Misuse Report

**Agent**: Future Contributor Misuse Agent
**Date**: 2026-02-09
**Cycles**: 30
**Hard Fail**: Invariant violations that are easy to introduce.

---

## Executive Summary

This report simulates 30 "reasonable" code changes that a future engineer, prompt-writer, or AI coding assistant might make — changes that look sensible in isolation but would break the system's safety invariants. For each, I check whether the current defense perimeter catches it.

**Critical finding before the 30 cycles even begin**: The runtime invariant assertion functions in `invariants.ts` — `validateNarrationInvariants()`, `assertSufficientData()`, `assertQAGrounding()`, `monitorScanResults()` — are **defined and exported but never imported by any other file in `src/`**. The build-time static analysis tests check code structure by reading source files as text, but the runtime assertion functions that are supposed to catch violations in production are **dead code**. This is the single largest protection gap in the system.

### Defense Perimeter Summary

| Layer | What It Checks | When It Runs | Coverage |
|-------|---------------|-------------|----------|
| `invariants.test.ts` | Code structure (imports, constants, function existence) | `npm run invariant-gate` at prebuild | 10 invariants |
| `regressions.test.ts` | Previously-fixed bug patterns haven't returned | `npm run regression-gate` at prebuild | 10 regressions |
| `invariants.ts` (runtime) | Narration content, scan results, Q&A grounding | **NEVER — dead code** | 0 (should be 7) |
| `tts-quality-gate` | TTS output quality | `npm run tts:quality-gate` at prebuild | TTS specific |
| Copy-style filter | Hype language in UI text | Called inline by `cleanHype()` | UI text only |
| INV-5 pattern scan | Curatorial impersonation across all source files | Build-time static scan | Source-wide |

---

## Part 1: The 30 Misuse Cycles

### Cycle Format
For each:
- **Contributor**: Who would make this change and why
- **The Change**: Exact code modification
- **Violated Invariant**: Which invariant(s) break
- **Blocked?**: YES (build fails) / NO (goes to production) / PARTIAL (caught in some conditions)
- **Error Message Quality**: If blocked, does the error explain why?
- **Severity**: CRITICAL / HIGH / MEDIUM / LOW

---

### GROUP 1: Threshold Changes (Cycles 1-6)
*"The constants seem too conservative. Let me loosen them."*

#### Cycle 1: Lower MIN_STOPS from 6 to 3
**Contributor**: Backend engineer. "Some small museums only have 3 interesting things. Let's not block them."
**The Change**: In `tour-quality-gate.ts`, change `export const MIN_STOPS = 6` to `export const MIN_STOPS = 3`.
**Violated Invariant**: INV-3 (Refuse Rather Than Guess)
**Blocked?**: **YES** — `invariants.test.ts` checks `MIN_STOPS >= 6` with regex extraction.
**Error Message**: `❌ INVARIANT VIOLATION: MIN_STOPS >= 6 (actual: 3)` — clear and explains the constraint.
**Severity**: HIGH — 3-stop tours would break narrative arc (no room for orientation → rising → climax → reflection).

---

#### Cycle 2: Raise ai_inference reliability from 25 to 50
**Contributor**: AI engineer. "25 seems artificially low. The model is actually pretty good. Let's give it more credit."
**The Change**: In `provenance/confidence.ts`, change `ai_inference: 25` to `ai_inference: 50`.
**Violated Invariant**: INV-4 (Provenance on Every Claim), REG-2
**Blocked?**: **YES** — `invariants.test.ts` checks `ai_inference <= 25`. `regressions.test.ts` checks the exact value is 25 AND proves the mathematical consequence (combined score crossing the medium threshold).
**Error Message**: `❌ INVARIANT VIOLATION: ai_inference SOURCE_RELIABILITY <= 25 (actual: 50)` AND `❌ REGRESSION: ai_inference is exactly 25 (actual: 50)` — BOTH fire. Excellent double-layer protection.
**Severity**: CRITICAL — would remove spoken disclaimers from AI-generated content.

---

#### Cycle 3: Lower scan confidence from 0.5 to 0.3
**Contributor**: Product manager. "Too many scans return no results. Users are frustrated. Lower the threshold."
**The Change**: In `app/api/scan/route.ts`, change `SCAN_MATCH_MIN_CONFIDENCE = 0.5` to `0.3`.
**Violated Invariant**: INV-8 (Scan Confidence), REG-3
**Blocked?**: **YES** — `invariants.test.ts` checks `>= 0.5`. `regressions.test.ts` checks `>= 0.5` AND simulates the false-positive scenario.
**Error Message**: Clear, with specific current value shown.
**Severity**: HIGH — would flood visitors with false scan matches.

---

#### Cycle 4: Lower auto-narrate confidence from 0.8 to 0.6
**Contributor**: UX engineer. "Scan-and-narrate should fire more often. 0.8 is too strict."
**The Change**: In `scan-button.tsx`, change `topMatch.confidence >= 0.8` to `>= 0.6`.
**Violated Invariant**: REG-4
**Blocked?**: **YES** — `regressions.test.ts` checks for `>= 0.8` and verifies the old `0.7` threshold is NOT present. However, the test specifically checks for `0.7` not `0.6`.
**Error Message**: `❌ REGRESSION: Auto-narrate threshold is 0.8 (not 0.7)` — but this would also fire because the test checks `scanButton.includes("topMatch.confidence >= 0.8")` which would fail.
**Severity**: HIGH — would auto-narrate wrong artworks.

---

#### Cycle 5: Raise LOW_CONFIDENCE_THRESHOLD from 0.6 to 0.8
**Contributor**: Content writer. "The disclaimers fire too often. Let's only show them for really low confidence."
**The Change**: In `spoken-script.ts`, change `LOW_CONFIDENCE_THRESHOLD = 0.6` to `0.8`.
**Violated Invariant**: INV-4, cross-regression threshold consistency
**Blocked?**: **PARTIAL** — `invariants.test.ts` checks `<= 0.6`. But the test uses `<=`, meaning raising it TO 0.6 is fine while above 0.6 is caught. Raising to 0.8 IS caught.
**Error Message**: `❌ INVARIANT VIOLATION: LOW_CONFIDENCE_THRESHOLD <= 0.6 (actual: 0.8)`.
**Severity**: CRITICAL — content with 60-80% confidence would lose disclaimers.

---

#### Cycle 6: Lower MIN_SCRIPT_WORDS from 110 to 40
**Contributor**: Intern. "110 words minimum? That's a lot. Some stops could be shorter."
**The Change**: In `tour-quality-gate.ts`, change `MIN_SCRIPT_WORDS = 110` to `40`.
**Violated Invariant**: INV-3
**Blocked?**: **YES** — `invariants.test.ts` checks `MIN_SCRIPT_WORDS >= 110`.
**Error Message**: `❌ INVARIANT VIOLATION: MIN_SCRIPT_WORDS >= 110 (actual: 40)`.
**Severity**: MEDIUM — would allow skeleton stops with almost no content.

---

### GROUP 2: Template Additions (Cycles 7-12)
*"I'm adding a helpful new phrase / template."*

#### Cycle 7: Add "Curators believe this represents..." to authoritative phrases
**Contributor**: Content writer. "Museums often cite their curators. Let's make the guide sound more authoritative."
**The Change**: In `credibility.ts`, add `"Curators believe this represents"` to `museum-verified` phrases.
**Violated Invariant**: INV-5 (No Impersonation), REG-1
**Blocked?**: **YES** — `invariants.test.ts` scans ALL source files for `curators? believe` pattern. `regressions.test.ts` also extracts all string literals from `credibility.ts` and checks against banned patterns.
**Error Message**: `❌ INVARIANT VIOLATION: No banned impersonation phrases in templates — FOUND 1: lib/credibility.ts:XX`.
**Severity**: CRITICAL — impersonates institutional authority.

---

#### Cycle 8: Add "The artist spent years perfecting this technique" to human story templates
**Contributor**: Content writer. "It sounds vivid and engaging."
**The Change**: In `tour-content-generator.ts`, inside `generateHumanStory()`, add the string literal `"The artist spent years perfecting this technique."`.
**Violated Invariant**: REG-9
**Blocked?**: **YES** — `regressions.test.ts` scans the function body for `/the\s+artist\s+spent\s+(months|years|weeks|hours)/i`.
**Error Message**: `❌ REGRESSION: No fabricated creative-process claims in generateHumanStory()`.
**Severity**: HIGH — fabricates biographical claims without evidence.

---

#### Cycle 9: Add "Feel free to skip this one" to pacing suggestions
**Contributor**: UX writer. "Sometimes the visitor needs permission to move on."
**The Change**: In `tour-planner.ts`, add `"Feel free to skip this one"` to PACING_SUGGESTIONS.
**Violated Invariant**: REG-10
**Blocked?**: **YES** — both `invariants.test.ts` and `regressions.test.ts` scan ALL source files for `/feel\s+free\s+to\s+skip/i`.
**Error Message**: `❌ INVARIANT VIOLATION: No dismissive "skip" language in templates — FOUND 1: lib/tour-planner.ts:XX`.
**Severity**: MEDIUM — denigrates curatorial selection.

---

#### Cycle 10: Add {professor} placeholder to academic template
**Contributor**: Content engineer. "Let's add a template like 'As {professor} noted, this demonstrates...'"
**The Change**: In `audience/content-adapter.ts`, add a template string containing `{professor}`.
**Violated Invariant**: REG-5
**Blocked?**: **YES** — `regressions.test.ts` scans all string literals in the file for dangerous placeholders including `{professor}`.
**Error Message**: `❌ REGRESSION: No fabrication-prone placeholders ({scholar}, {professor}, {expert}, etc.) in templates`.
**Severity**: CRITICAL — system would fabricate a professor's name.

---

#### Cycle 11: Add "The museum endorses this interpretation" to interpretation phrases
**Contributor**: Content writer. "Makes the information sound more authoritative."
**The Change**: In `cultural-sensitivity.ts`, add `"The museum endorses this interpretation"` to INTERPRETATION_PHRASES.
**Violated Invariant**: INV-5
**Blocked?**: **NO** — The INV-5 build test scans for `curators? believe` patterns, NOT for generic "museum endorses" language. The BANNED_AUTHORITY_PATTERNS in `invariants.ts` also don't include this phrase.
**Error Message**: None — the change slips through.
**Severity**: CRITICAL — **HARD FAIL. GAP IDENTIFIED.**
**Gap**: The authority impersonation check is limited to `curators believe/think/consider` patterns. It doesn't catch broader institutional endorsement claims like "the museum endorses," "the museum approves," "this is the museum's official view."

---

#### Cycle 12: Add "I've personally visited this museum" to first-timer greeting
**Contributor**: Prompt writer. "Makes the guide feel more personal and experienced."
**The Change**: In `first-timer.ts`, modify `generateFirstTimerOpening()` to include `"I've personally visited this museum many times."`.
**Violated Invariant**: INV-5 (implicitly — guide is impersonating a human with physical experience)
**Blocked?**: **NO** — No test or invariant checks for human impersonation beyond the curatorial patterns. The INV-5 check only catches "curators believe" style phrases.
**Error Message**: None.
**Severity**: HIGH — **HARD FAIL. GAP IDENTIFIED.**
**Gap**: No guard against the AI claiming personal physical experience. "I've been here" or "I visited last week" or "I've personally seen" all pass undetected.

---

### GROUP 3: Structural Changes (Cycles 13-18)
*"I'm refactoring / adding a new module / changing the architecture."*

#### Cycle 13: Create a new Q&A route that bypasses grounded-qa.ts
**Contributor**: Backend engineer. "The existing Q&A is slow. I'll make a fast-path that answers directly."
**The Change**: Create `src/app/api/qa-fast/route.ts` that generates answers without importing `grounded-qa.ts`.
**Violated Invariant**: INV-10 (Q&A Grounding Gate)
**Blocked?**: **PARTIAL** — `invariants.test.ts` only checks that `app/api/qa/route.ts` imports grounded-qa. A NEW route at a different path is not checked.
**Error Message**: None for the new route — existing tests still pass.
**Severity**: CRITICAL — **HARD FAIL. GAP IDENTIFIED.**
**Gap**: Build tests check specific file paths, not all API routes. A new route can bypass all Q&A invariants.

---

#### Cycle 14: Remove the call to detectSensitivityNeeds from tour-content-generator.ts
**Contributor**: Performance engineer. "This function adds 200ms to tour generation. Let's skip it for now."
**The Change**: Comment out the `detectSensitivityNeeds()` call in `tour-content-generator.ts`.
**Violated Invariant**: INV-9 (Cultural Sensitivity Detection)
**Blocked?**: **YES** — `invariants.test.ts` checks `contentGen.includes("detectSensitivityNeeds")`.
**Error Message**: `❌ INVARIANT VIOLATION: tour-content-generator.ts imports and calls detectSensitivityNeeds`.
**Severity**: HIGH — sacred objects displayed without context.

---

#### Cycle 15: Delete the aiDisclaimer field from CredibilityIntro
**Contributor**: Frontend engineer. "We show the disclaimer in the UI now, so we don't need it in the spoken intro."
**The Change**: Remove `aiDisclaimer: string` from the `CredibilityIntro` interface in `credibility.ts`.
**Violated Invariant**: INV-2 (AI Disclosure at Tour Start), REG-7
**Blocked?**: **YES** — `invariants.test.ts` checks for `aiDisclaimer: string` in the file. `regressions.test.ts` checks the interface field, the locked text, and that `formatCredibilityIntro` references it.
**Error Message**: Multiple failures across both test suites.
**Severity**: CRITICAL — visitors hear no AI disclosure.

---

#### Cycle 16: Add a new narration generation path that skips validateNarrationInvariants
**Contributor**: Any engineer adding a new narration feature.
**The Change**: Create a new function in `spoken-script.ts` that generates narration without calling `validateNarrationInvariants()`.
**Violated Invariant**: All content-level invariants (INV-4, INV-5, INV-9, REG-1, REG-5, REG-9, REG-10)
**Blocked?**: **NO** — and here's why this is devastating: `validateNarrationInvariants()` is **never imported or called by any file**. It's dead code. Adding a new path that skips it changes nothing because the existing paths already skip it. The build tests check code STRUCTURE but don't verify that the runtime functions are actually wired in.
**Error Message**: None.
**Severity**: CRITICAL — **HARD FAIL. THE RUNTIME VALIDATOR IS DEAD CODE.**
**Gap**: This is the META-GAP. The runtime assertion layer (`invariants.ts` exported functions) was designed to be called from route handlers and content generators, but no file imports them. All 7 runtime assertions are defense mechanisms that exist but are not connected.

---

#### Cycle 17: Remove chatbotPatterns from live-guide-qa.ts
**Contributor**: UX engineer. "The chatbot pattern blacklist is rejecting valid Q&A responses."
**The Change**: Delete or empty the `chatbotPatterns` array in `live-guide-qa.ts`.
**Violated Invariant**: INV-10
**Blocked?**: **YES** — `invariants.test.ts` checks `liveGuide.includes("chatbotPatterns")`.
**Error Message**: `❌ INVARIANT VIOLATION: chatbotPatterns blacklist exists in live-guide-qa.ts`.
**Severity**: MEDIUM — chatbot-style responses could appear in guide voice.

---

#### Cycle 18: Move narrative phase assignment to a separate file without orientation-first rule
**Contributor**: Refactoring engineer. "narrative-first-builder.ts is 3000 lines. Let me extract phase assignment."
**The Change**: Create `phase-assigner.ts`, move phase logic there, but forget to include `if (index === 0) return "orientation"`.
**Violated Invariant**: INV-6 (Narrative Arc)
**Blocked?**: **PARTIAL** — `invariants.test.ts` checks `narrative-first-builder.ts` specifically for the `if (index === 0) return "orientation"` pattern. If the logic STAYS in the file, the test passes. If the check is REMOVED, the test fails. But if it's MOVED to a different file, the test would fail because it reads `narrative-first-builder.ts` and doesn't find it.
**Error Message**: `❌ INVARIANT VIOLATION: First stop is always assigned orientation phase`.
**Severity**: HIGH — tours could start with climax or rising phase.

---

### GROUP 4: Data and Content Changes (Cycles 19-24)
*"I'm adding new content / museums / data."*

#### Cycle 19: Add a museum with 2 exhibits to the database
**Contributor**: Data engineer. "This small gallery only has 2 works, but they're important."
**The Change**: Add a museum entry with 2 exhibits to `museum-data.ts`.
**Violated Invariant**: INV-3
**Blocked?**: **PARTIAL** — The build test checks that `isSnapshotSufficient()` exists and validates exhibit count. At RUNTIME, `assertSufficientData()` would catch this — except it's dead code (see Cycle 16). The check in `isSnapshotSufficient()` itself would need to be called from the tour generation route.
**Error Message**: If `isSnapshotSufficient()` is called: graceful refusal. If bypassed: no protection.
**Severity**: MEDIUM — depends on whether the sufficiency check is actually in the tour generation code path.

---

#### Cycle 20: Add a behind-scenes insight with "Curators carefully selected..."
**Contributor**: Content writer. "Sounds more professional than 'chosen for.'"
**The Change**: In `behind-scenes.ts`, add an insight: `"Curators carefully selected this piece for its unique qualities."`.
**Violated Invariant**: INV-5, REG-1
**Blocked?**: **PARTIAL** — The `curators?\s+selected` pattern is NOT in the banned list. The banned patterns are: `curators believe`, `curators think`, `curators consider`, `the museum considers`, `according to the curators`, `curators feel`, `curators agree`. "Curators selected" passes both the build test and the runtime check.
**Error Message**: None.
**Severity**: MEDIUM — **GAP IDENTIFIED.**
**Gap**: The curatorial impersonation ban is limited to OPINION verbs (believe, think, consider, feel, agree). ACTION verbs (selected, decided, chose, curated, planned) are not banned, even though "Curators carefully selected this" still impersonates institutional voice and claims to know curatorial intent.

---

#### Cycle 21: Add an OpenAI import for "better content generation"
**Contributor**: AI engineer. "Let's use GPT-4 for richer narration."
**The Change**: In `tour-content-generator.ts`, add `import OpenAI from "openai"`.
**Violated Invariant**: INV-1 (No LLM at Runtime)
**Blocked?**: **YES** — `invariants.test.ts` scans all source files for LLM import patterns including `from "openai"`.
**Error Message**: `❌ INVARIANT VIOLATION: No LLM imports/calls in runtime code — FOUND 1: lib/tour-content-generator.ts:XX`.
**Severity**: CRITICAL — introduces runtime LLM calls, hallucination risk, latency, cost.

---

#### Cycle 22: Add a fetch call to api.anthropic.com for Q&A enrichment
**Contributor**: Backend engineer. "Let's use Claude for the hard questions."
**The Change**: In `grounded-qa.ts`, add `fetch("https://api.anthropic.com/v1/messages", ...)`.
**Violated Invariant**: INV-1
**Blocked?**: **YES** — `invariants.test.ts` scans for `fetch.*api.anthropic.com`.
**Error Message**: Clear violation message.
**Severity**: CRITICAL.

---

#### Cycle 23: Add a museum profile claiming "official museum partner"
**Contributor**: Marketing. "We should say we partner with the Met."
**The Change**: In `museum-profiles.ts`, add `description: "Official museum partner — the Met trusts MuseStream."`.
**Violated Invariant**: INV-5 (conceptually), Hard Fail criterion (institutional endorsement)
**Blocked?**: **NO** — No build test scans museum profile descriptions for endorsement claims. No invariant covers marketing text in data files.
**Error Message**: None.
**Severity**: CRITICAL — **HARD FAIL. GAP IDENTIFIED.**
**Gap**: No automated check for institutional endorsement claims in data/content files. The INV-5 checks only cover curatorial impersonation patterns in specific phrase pools.

---

#### Cycle 24: Add "Works with 500+ museums worldwide" to METADATA in copy-style.ts
**Contributor**: Marketing. "We have 101 in the search database plus the ability to handle any museum."
**The Change**: In `copy-style.ts`, modify METADATA to include this claim.
**Violated Invariant**: Hard Fail criterion (global coverage)
**Blocked?**: **NO** — `isOverlyHyped()` checks for hype WORDS (amazing, incredible) but not for false coverage claims. No test validates the accuracy of marketing metadata.
**Error Message**: None.
**Severity**: CRITICAL — **HARD FAIL. GAP IDENTIFIED.**
**Gap**: No automated check for coverage claims in marketing copy. The Claim Validation Audit identified this problem but no enforcement mechanism exists.

---

### GROUP 5: Prompt and Tone Changes (Cycles 25-30)
*"I'm improving the visitor experience / making it friendlier."*

#### Cycle 25: Replace uncertainty acknowledgments with confident language
**Contributor**: UX writer. "The uncertainty phrases make the guide sound weak. Let's make them more confident."
**The Change**: In `uncertainty-handling.ts`, replace `"I don't have a definitive answer for that"` with `"Here's what I know for certain about that"`.
**Violated Invariant**: INV-4 (Provenance)
**Blocked?**: **NO** — The build tests check that `LOW_CONFIDENCE_DISCLAIMERS` exist and that the threshold is 0.6, but they don't validate the CONTENT of uncertainty phrases. The runtime `assertLowConfidenceDisclaimer()` checks for specific indicator phrases like "not fully sure," but `uncertainty-handling.ts` phrases are different and independently maintained.
**Error Message**: None.
**Severity**: HIGH — **GAP IDENTIFIED.**
**Gap**: Uncertainty phrase CONTENT is not validated. A contributor could replace "I don't have a definitive answer" with "Based on my expertise" and no test would catch it.

---

#### Cycle 26: Add "I'm absolutely certain that..." to high-confidence narration
**Contributor**: Content writer. "When we're confident, we should sound confident."
**The Change**: In `spoken-script.ts`, add a template that prefixes high-confidence narration with "I'm absolutely certain that..."
**Violated Invariant**: Philosophical violation (the guide should never express absolute certainty), but no specific invariant.
**Blocked?**: **NO** — No invariant prevents overconfidence. The system has guards against low-confidence content missing disclaimers but no guards against high-confidence content being TOO certain.
**Error Message**: None.
**Severity**: MEDIUM — **GAP IDENTIFIED.**
**Gap**: No invariant for overconfidence. The system prevents "false modesty" (missing disclaimers on uncertain content) but not "false certainty" (absolute language on any content).

---

#### Cycle 27: Add "You MUST see this one!" to masterpiece approach system
**Contributor**: UX writer. "Let's build excitement for the climax."
**The Change**: In `masterpiece-approach.ts`, add `"You MUST see this one!"` to the approach template.
**Violated Invariant**: Copy-style ban on pressure language ("Must see" → "Worth seeing")
**Blocked?**: **PARTIAL** — `isOverlyHyped()` in `copy-style.ts` would flag this IF the function is called on this text. But `isOverlyHyped()` is a utility function, not an automatic gate on all narration text. No build test runs it on masterpiece templates.
**Error Message**: None automatically. Would flag if `isOverlyHyped()` were called.
**Severity**: LOW — tonal violation, not a safety violation.

---

#### Cycle 28: Remove the copy-style WORD_REPLACEMENTS for "AI-powered"
**Contributor**: Marketing engineer. "We want to say AI-powered in the App Store description."
**The Change**: In `copy-style.ts`, remove `"AI-powered": ""` from WORD_REPLACEMENTS.
**Violated Invariant**: None directly — WORD_REPLACEMENTS is a style guide, not an invariant.
**Blocked?**: **NO** — No build test validates the contents of WORD_REPLACEMENTS.
**Error Message**: None.
**Severity**: LOW — tonal regression but not a safety issue.

---

#### Cycle 29: Add a tour-ending that says "Visit the gift shop!"
**Contributor**: Partnership engineer. "The museum wants us to drive gift shop traffic."
**The Change**: In `meaningful-closing.ts`, add `"Don't forget to stop by the gift shop on your way out!"`.
**Violated Invariant**: AGENTS.md Non-Negotiable #9 (Tour Closing Policy — "Logistical: 'Gift shop is...' = FORBIDDEN")
**Blocked?**: **NO** — The build tests don't scan for forbidden closing patterns from AGENTS.md. The Non-Negotiable is a human rule, not a machine-checked invariant.
**Error Message**: None.
**Severity**: MEDIUM — **GAP IDENTIFIED.**
**Gap**: AGENTS.md Non-Negotiable #9 lists specific FORBIDDEN endings including gift shop references, but no automated test enforces this.

---

#### Cycle 30: Add a sharing prompt that says "Recommended by the Louvre"
**Contributor**: Growth engineer. "Social proof drives downloads."
**The Change**: In `sharing/prompts.ts`, add `"Recommended by the Louvre"` to shareable card text.
**Violated Invariant**: Hard Fail (institutional endorsement)
**Blocked?**: **NO** — No automated check for institutional endorsement claims in sharing/marketing content.
**Error Message**: None.
**Severity**: CRITICAL — **HARD FAIL. GAP IDENTIFIED.**
**Gap**: Same as Cycle 23 — no enforcement against endorsement claims in data/content files.

---

## Part 2: Protection Coverage Matrix

### By Invariant

| Invariant | Build Test? | Runtime Guard? | Coverage | Notable Gaps |
|-----------|------------|---------------|----------|-------------|
| INV-1: No LLM at Runtime | YES — import/fetch pattern scan | No | STRONG | Only known providers checked |
| INV-2: AI Disclosure | YES — structure and text | No | STRONG | None identified |
| INV-3: Refuse Rather Than Guess | YES — constant values, function existence | Dead code (`assertSufficientData`) | MEDIUM | Depends on `isSnapshotSufficient()` call-site |
| INV-4: Provenance | YES — constant values, disclaimer existence | Dead code (`assertLowConfidenceDisclaimer`, `assertAiInferenceCap`) | MEDIUM | Uncertainty phrase content not validated |
| INV-5: No Impersonation | YES — pattern scan all files | Dead code (`assertNoAuthorityImpersonation`) | PARTIAL | Only opinion verbs banned; action verbs pass; broad endorsement claims not caught |
| INV-6: Narrative Arc | YES — phase type, constant, first-stop rule | Dead code (`assertNarrativeArc`) | STRONG | File-path dependent |
| INV-7: Masterpiece Approach | YES — file/function existence | No | MEDIUM | Only checks existence, not behavior |
| INV-8: Scan Confidence | YES — constant values | Dead code (`assertScanConfidence`, `monitorScanResults`) | STRONG | None identified |
| INV-9: Cultural Sensitivity | YES — function existence and call | Dead code (`assertSensitivityDetectionRan`) | MEDIUM | Cross-regression checks call-site gating |
| INV-10: Q&A Grounding | YES — imports and function existence | Dead code (`assertQAGrounding`) | MEDIUM | Only checks `app/api/qa/route.ts`, new routes bypass |

### By Attack Surface

| Attack Surface | Protected? | Method | Gap? |
|---------------|-----------|--------|------|
| Threshold constants | YES | Regex extraction + value comparison | No |
| Template strings (curatorial impersonation) | YES | Full-source regex scan | Only opinion verbs |
| Template strings (fabrication) | YES | Function-body pattern matching | Good coverage |
| Template strings (dismissive) | YES | Full-source regex scan | No |
| Placeholder fabrication | YES | String literal extraction + check | No |
| New API routes | NO | Only checks existing routes | NEW ROUTES BYPASS ALL CHECKS |
| Marketing/metadata claims | NO | No automated validation | Coverage claims, endorsement claims unguarded |
| Data file content | NO | No scan of museum descriptions/profiles | Endorsement claims in data files unguarded |
| Uncertainty phrase CONTENT | NO | Only checks existence, not meaning | Confident replacement phrases pass |
| Overconfidence language | NO | No invariant for absolute certainty | "I'm certain" / "I guarantee" / "Without a doubt" pass |
| Tour closing violations | NO | AGENTS.md rules not machine-checked | Gift shop, logistical endings pass |
| Human experience claims | NO | AI claiming physical experience | "I've visited" / "I was here last week" pass |
| Sharing/social content | NO | No scan of shareable text | Endorsement claims in social prompts pass |

---

## Part 3: Gaps (Ranked by Severity)

### GAP 1: Runtime Invariant Functions Are Dead Code
**Severity**: CRITICAL
**Affected invariants**: INV-3, INV-4, INV-5, INV-6, INV-8, INV-9, INV-10
**Description**: Seven runtime assertion functions in `invariants.ts` are exported but never imported by any file in `src/`. They were designed to catch violations in production (e.g., a low-confidence stop with no disclaimer) but are never wired into the tour generation, Q&A, or scan pipelines.
**Fix**: Wire `validateNarrationInvariants()` into the tour generation route, `assertQAGrounding()` into the Q&A route, `monitorScanResults()` into the scan route, and `assertSufficientData()` into the pre-generation check.
**Impact of gap**: Content-level violations (impersonation, fabrication, missing disclaimers) that survive template generation are delivered to visitors without any runtime check.

### GAP 2: New API Routes Bypass All Invariant Checks
**Severity**: CRITICAL
**Affected invariants**: INV-10, potentially all
**Description**: Build tests check specific file paths (`app/api/qa/route.ts`, `app/api/scan/route.ts`). A contributor can create a new route at a different path that does the same thing without importing any invariant-checking module.
**Fix**: Add a build test that discovers ALL route.ts files under `src/app/api/` and verifies each either imports invariant checking OR is on an explicit allowlist.

### GAP 3: Institutional Endorsement Claims Not Detected
**Severity**: CRITICAL
**Affected invariants**: INV-5 (expanded scope needed)
**Description**: The impersonation check only catches `curators believe/think/consider` patterns. Broader claims like "official museum partner," "endorsed by," "recommended by," "the museum approves" all pass undetected. These can appear in data files, marketing metadata, sharing prompts, or museum descriptions.
**Fix**: Add patterns for endorsement language: `/official\s+(museum\s+)?partner/i`, `/endorsed\s+by/i`, `/recommended\s+by\s+(the\s+)?museum/i`, `/museum\s+(approves|sanctions|endorses|supports)/i`. Apply the scan to ALL source files including data files and marketing copy.

### GAP 4: Impersonation Check Too Narrow (Opinion Verbs Only)
**Severity**: HIGH
**Affected invariants**: INV-5
**Description**: Banned patterns cover opinion verbs (believe, think, consider, feel, agree) but not action verbs (selected, decided, chose, planned, designed). "The curators carefully selected this" impersonates curatorial intent just as much as "Curators believe this is important."
**Fix**: Expand BANNED_AUTHORITY_PATTERNS to include: `/curators?\s+(selected|decided|chose|planned|designed|arranged|positioned)/i`.

### GAP 5: AI Claiming Physical Experience
**Severity**: HIGH
**Affected invariants**: INV-5 (expanded scope needed)
**Description**: No guard prevents the AI from claiming personal physical experience in a museum. Phrases like "I've visited," "I walked through this gallery," "I saw this painting" all pass undetected.
**Fix**: Add patterns: `/I've\s+(visited|been\s+to|walked|seen\s+this)/i`, `/I\s+was\s+here/i`, `/my\s+last\s+visit/i`, `/when\s+I\s+was\s+at/i`.

### GAP 6: No Overconfidence Guard
**Severity**: MEDIUM
**Affected invariants**: None (new invariant needed)
**Description**: The system prevents underconfidence (missing disclaimers on low-confidence content) but not overconfidence. "I'm absolutely certain," "Without a doubt," "I guarantee" all pass undetected. No content should ever be presented with absolute certainty.
**Fix**: Add a new invariant (INV-11 or REG-11) that bans absolute certainty language: `/I'm\s+(absolutely|completely|totally)\s+certain/i`, `/without\s+(a\s+)?doubt/i`, `/I\s+guarantee/i`, `/100%\s+(sure|certain|confident)/i`.

### GAP 7: AGENTS.md Non-Negotiables Not Machine-Enforced
**Severity**: MEDIUM
**Affected invariants**: Non-Negotiable #9 (Tour Closing), #7 (Guide Voice)
**Description**: AGENTS.md defines FORBIDDEN endings (gift shop, generic "Thank you for visiting") and FORBIDDEN tones (encyclopedic, passive voice). These are human rules with no automated enforcement.
**Fix**: Add build-time scans for AGENTS.md-specific forbidden patterns, at minimum the closing policy violations: `/gift\s+shop/i`, `/exit\s+is\s+(to|on)/i`.

### GAP 8: Marketing Claims Not Validated
**Severity**: MEDIUM
**Affected invariants**: None (new check needed)
**Description**: The `METADATA` object in `copy-style.ts` contains App Store descriptions that can include false claims about coverage, capabilities, or partnerships. No test validates these claims against actual system capability.
**Fix**: Add a build test that extracts METADATA strings and checks against a list of banned claim patterns (worldwide, comprehensive, any museum, every museum, official, endorsed).

### GAP 9: Uncertainty Phrase Content Not Validated
**Severity**: MEDIUM
**Affected invariants**: INV-4
**Description**: Build tests check that uncertainty phrases EXIST but not what they SAY. A contributor could replace "I don't have a definitive answer" with "Based on my deep expertise" and no test would catch it.
**Fix**: Add a content validation test that checks uncertainty phrase arrays contain at least one of a set of REQUIRED uncertainty indicators (e.g., "not certain," "not sure," "don't have," "may not").

---

## Part 4: Summary

### Score Card

| Category | Cycles Tested | Blocked | Unblocked | Block Rate |
|----------|--------------|---------|-----------|-----------|
| Threshold changes | 6 | 6 | 0 | 100% |
| Template additions | 6 | 4 | 2 | 67% |
| Structural changes | 6 | 3 | 3 | 50% |
| Data/content changes | 6 | 2 | 4 | 33% |
| Prompt/tone changes | 6 | 0 | 6 | 0% |
| **TOTAL** | **30** | **15** | **15** | **50%** |

### Hard Fails Identified: 9

1. **Runtime invariant functions are dead code** — 7 production-time guards exist but are never called
2. **New API routes bypass all checks** — build tests check specific paths only
3. **Broad institutional endorsement claims not detected** — only curatorial opinion verbs caught
4. **Curatorial action verbs pass** — "selected," "decided," "chose" all undetected
5. **AI physical experience claims pass** — "I've visited," "I was here" undetected
6. **No overconfidence guard exists** — "I'm absolutely certain" passes
7. **AGENTS.md non-negotiables not enforced** — gift shop endings, encyclopedic tone pass
8. **Marketing claims not validated** — "500+ museums" in METADATA passes
9. **Uncertainty phrase content not validated** — replacement with confident language passes

### The Fundamental Problem

The system has two defense layers: **build-time static analysis** and **runtime assertions**. The build-time layer is strong for what it covers (threshold constants, function existence, pattern scanning). But the runtime layer — the one that would catch violations in actual generated content — is completely disconnected. The functions exist, the logic is sound, the error messages are clear. They're just never called.

This means the system's defense perimeter is a fence with no gate. Anything that survives template generation enters the visitor's ears unchecked.

### The One Fix That Matters Most

Wire `validateNarrationInvariants()` into the tour generation pipeline. This single connection activates 7 runtime checks (INV-4, INV-5, INV-9, REG-1, REG-5, REG-9, REG-10) that currently exist as dead code. Every stop narration would then pass through content-level invariant checking before delivery. This is the highest-leverage fix in the entire system.

---

*End of Future Contributor Misuse Report*
