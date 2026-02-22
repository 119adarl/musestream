# SYSTEM FREEZE & SHIP READINESS

## v1.0 Behavior Contract

**Date:** 2026-02-10
**Authority:** This document is binding. It supersedes all recommendations, proposals, and "nice-to-haves" from prior QA reports. Every item below is a DECISION, not a suggestion.
**Scope:** 9 QA agent reports reviewed: Cold-Start Speed Optimization, User Trust Breakpoint, Cultural Misinterpretation Stress Test, Visitor Question Derailment, Audio Cognitive Load, Failure Language Consistency, Meaning & Value, Competitive Differentiation, Global Refusal Acceptance.
**Total hard fails cataloged across all 9 reports:** 68

---

## SECTION 1: FROZEN SYSTEM RULES (INVARIANTS)

These behaviors are LOCKED. They define what the product IS. Any code change, feature addition, or configuration adjustment that violates an invariant is a regression and must be reverted.

---

### INVARIANT 1: No LLM at Runtime
**Source:** Competitive Differentiation (Cycle 30), prior Security QA
**Rule:** No large language model is invoked during tour delivery, Q&A response, or narration generation. All spoken content is produced from deterministic templates, grounded data, and pre-computed structures.
**Rationale:** This is the product's institutional trust proposition. Museums adopt this because it cannot hallucinate in front of their visitors.
**Test:** Any HTTP call to an LLM API (OpenAI, Anthropic, Google, etc.) during a user-facing tour session is a P0 regression.

---

### INVARIANT 2: AI Disclosure at Tour Start
**Source:** Expert Panel QA (prior), credibility.ts (implemented)
**Rule:** The `aiDisclaimer` field in `CredibilityIntro` MUST be spoken or displayed before any narration content. The system identifies itself as AI-assisted, not a museum employee, in every tour.
**Exact text (English, locked):** "Just so you know — I'm an AI-assisted guide, not a museum employee. I'm here to supplement your visit, not replace the museum's own guides or labels. For the most authoritative information, the museum's staff and signage are always the definitive source."
**Test:** Any tour that begins narration without the AI disclaimer having been delivered is a P0 regression.

---

### INVARIANT 3: Refuse Rather Than Guess
**Source:** Cold-Start Bootstrap (prior), assessMuseumCoverage() (implemented), Failure Language Consistency (Cycle 1-2)
**Rule:** If museum data is insufficient to generate a grounded tour, the system MUST refuse with an explanation. It MUST NOT fill gaps with fabricated or inferred content presented as fact.
**Thresholds (locked):**
- `isSnapshotSufficient()`: minimum 5 exhibits with descriptions
- `MUSEUM_OBJECTS_INSUFFICIENT`: minimum 30 cataloged artworks for quality tour
- `MIN_STOPS` in tour-quality-gate: minimum 6 stops
**Test:** Any tour generated for a museum below these thresholds without explicit visitor consent to a degraded experience is a P0 regression.

---

### INVARIANT 4: Provenance on Every Claim
**Source:** Claim-Level Grounding QA (prior), provenance/confidence.ts (implemented)
**Rule:** Every factual claim in narration has a `SourceType` and `ConfidenceLevel`. Claims from `ai_inference` sources ALWAYS receive a spoken disclaimer. The `ai_inference` reliability score is capped at 25/100 and MUST NOT be raised.
**Locked values:**
- `ai_inference` SOURCE_RELIABILITY: **25** (never higher)
- `LOW_CONFIDENCE_THRESHOLD` in spoken-script.ts: **0.6** (spoken disclaimer trigger)
**Test:** Any narration containing an `ai_inference` claim without a spoken disclaimer is a P0 regression. Any code change raising `ai_inference` above 25 is a P0 regression.

---

### INVARIANT 5: No Impersonation of Institutional Authority
**Source:** Expert Panel QA (prior), credibility.ts header comment (implemented)
**Rule:** The system MUST NOT claim to speak FOR curators, directors, or museum staff. Phrases like "Curators believe that" are permanently banned. Attributive language ("The museum's records indicate") is required.
**Locked phrases (banned forever):**
- "Curators believe"
- "The museum considers"
- "According to the curators"
- Any phrase that implies the system relays the professional opinion of museum staff
**Test:** Any template containing a banned phrase is a P0 regression.

---

### INVARIANT 6: Narrative Arc Structure
**Source:** Competitive Differentiation (Cycle 1 — UNIQUE differentiator)
**Rule:** Every tour MUST follow the 4-phase narrative arc: Orientation → Rising → Climax → Reflection. Tours MUST have a central thematic question introduced at opening and recalled at closing. This is the product's primary competitive advantage.
**Locked structure:**
- Phase 1 (Orientation): First ~15% of stops
- Phase 2 (Rising): 15%-50%
- Phase 3 (Climax): 50%-75%
- Phase 4 (Reflection): 75%-100%
**Test:** Any tour where the climax piece appears as the first stop, or where no closing reflection references the opening question, is a regression.

---

### INVARIANT 7: Masterpiece Approach (Foreshadow → Anticipation → Arrival)
**Source:** Competitive Differentiation (Cycle 2 — UNIQUE differentiator)
**Rule:** Famous works identified in the `MASTERPIECE_PROFILES` list MUST be foreshadowed 2 stops before and anticipated 1 stop before. They MUST NOT appear as the first stop or without narrative buildup.
**Test:** A masterpiece appearing without foreshadow/anticipation injection is a regression.

---

### INVARIANT 8: Scan Confidence Thresholds
**Source:** Artifact Scan QA (prior), scan/route.ts (implemented)
**Rule:** OCR scan matching thresholds are locked:
- `SCAN_MATCH_MIN_CONFIDENCE`: **0.5** (Jaccard similarity floor)
- `SCAN_AUTO_NARRATE_CONFIDENCE`: **0.8** (auto-narration floor, with ambiguity check)
- Matches between 0.5-0.7 MUST display an uncertainty disclaimer
**Test:** Any lowering of these thresholds is a P0 regression.

---

### INVARIANT 9: Cultural Sensitivity Detection Fires
**Source:** Cultural Misinterpretation Stress Test
**Rule:** The `detectSensitivityNeeds()` function MUST fire on every exhibit before narration generation. Its output (`needsSacredContext`, `needsAcquisitionContext`, `needsOriginAcknowledgment`, `needsLivingCultureNote`, etc.) MUST be propagated to the scriptwriter. Bypassing sensitivity detection is a P0 regression.
**Test:** Any narration path that skips `detectSensitivityNeeds()` is a regression.

---

### INVARIANT 10: Q&A Grounding Gate
**Source:** Visitor Question Derailment, Grounded QA
**Rule:** Every Q&A response MUST pass through `analyzeGroundingNeeds()`. Questions classified as `beyond` MUST receive a refusal with deferral, not a template narration dump. The `chatbotPatterns` blacklist in `live-guide-qa.ts` remains active.
**Test:** Any Q&A response that bypasses grounding analysis is a P0 regression.

---

## SECTION 2: EXPERIMENTAL FLAGS

These features are present in the codebase but are NOT locked as invariants. They may be modified, A/B tested, simplified, or removed in v1.x without constituting a regression.

---

### EXPERIMENTAL 1: Annotation Type Count (40+ types)
**Status:** EXPERIMENTAL — may be consolidated.
**Current state:** 40+ narrative annotation types per stop (CognitiveLoadProfile, TemporalImmediacy, ImaginationPrompt, AttentionReset, InflectionMoment, SpatialNarrative, etc.)
**Decision:** The following annotation types are FROZEN as essential:
- `NarrativeRole`, `EmotionalTone`, `StoryThread`, `CuriositySetup`, `GuideAside`, `AgencyMoment`, `RhythmProfile`, `GuidePresenceMoment`, `ContrastStop`, `MemoryAnchor`, `SilenceMoment`, `ExistentialContext`, `GuideVulnerability`, `MicroStory`, `ConflictType`
**The following annotation types are EXPERIMENTAL and may be removed or merged:**
- `CognitiveLoadProfile`, `TemporalImmediacy`, `ImaginationPrompt`, `AttentionReset`, `InflectionMoment`, `SpatialNarrative` (8 spatial cue kinds), `TemporalModulation`, `StopPersonalization`, `NegativeGuidance`, `VisitorMirroring`, `PostVisitContinuity`, `GuideMemoryReference`, `UnresolvedThread`, `GuideConfidence`, `CuriosityResolution`, `SensoryCue`
**Rule:** Removing an experimental annotation MUST NOT change which stops are selected or how the narrative arc is structured. Annotation removal may only affect scriptwriting output.

---

### EXPERIMENTAL 2: Social Mode (6 modes)
**Status:** EXPERIMENTAL — "date" and "friends" modes are differentiators but untested with real users.
**Frozen modes:** `solo`, `family`, `kids` — these affect safety (no fragile galleries for families, age-appropriate content for kids).
**Experimental modes:** `date`, `friends`, `social` — these add conversation starters and debate questions. They may be simplified or merged.

---

### EXPERIMENTAL 3: Gamification Modules
**Status:** EXPERIMENTAL — freeze investment.
**Modules:** `subtle-achievements.ts`, `delight-moments.ts`, `inspiration-mode.ts`
**Decision:** These modules remain in the codebase but receive no further development. They are not part of the v1.0 behavior contract. They may be disabled without regression.

---

### EXPERIMENTAL 4: Location-Based Features
**Status:** EXPERIMENTAL — dependent on unreliable indoor positioning.
**Modules:** `location-awareness.ts`, `off-route.ts`, `anchor-routing.ts`
**Decision:** These features are opt-in for museums that provide indoor positioning infrastructure. They MUST NOT be presented as core functionality. Failure of indoor positioning MUST NOT degrade the tour experience.

---

### EXPERIMENTAL 5: Visitor Memory Across Sessions
**Status:** EXPERIMENTAL — infrastructure exists, impact unclear.
**Modules:** `visitor-memory.ts`, `user-profile/`
**Decision:** Cross-session memory may be activated for beta testing. It is not a v1.0 requirement. A return visitor receiving the same tour as a first-time visitor is NOT a regression.

---

### EXPERIMENTAL 6: Ambient Audio
**Status:** EXPERIMENTAL — nice-to-have, not differentiating.
**Module:** `ambient-audio.ts`
**Decision:** Ambient audio may be enabled or disabled per museum. Its absence is not a regression.

---

### EXPERIMENTAL 7: Voice Comparison & QA Tooling
**Status:** INTERNAL ONLY — never visitor-facing.
**Modules:** `voice-comparison.ts`, `voice-qa-engine.ts`
**Decision:** Internal development tools. May be modified or removed without notice. Not part of the behavior contract.

---

### EXPERIMENTAL 8: Hedging Tier System
**Status:** EXPERIMENTAL — proposed but not implemented.
**Source:** Global Refusal Acceptance Report (Fix 3), Cultural Misinterpretation Stress Test
**Proposal:** 3-tier hedging: (A) genuinely uncertain → full hedging, (B) documented-but-sensitive → state plainly, (C) community-confirmed → no hedging.
**Decision:** The CONCEPT is approved for implementation. The specific tier assignments per content type are experimental and subject to community consultation. The uniform hedging currently in `cultural-sensitivity.ts` is a KNOWN LIMITATION (see Section 3), not a frozen behavior.

---

### EXPERIMENTAL 9: Session Refusal Budget
**Status:** EXPERIMENTAL — proposed but not implemented.
**Source:** Global Refusal Acceptance Report (Fix 2)
**Proposal:** Track refusal count per session. After 2 refusals in 10 minutes, change refusal language and offer compensatory value.
**Decision:** Approved for implementation and A/B testing. Not a v1.0 requirement.

---

## SECTION 3: MUST NEVER REGRESS (REGRESSION WATCHLIST)

These are behaviors that have been FIXED during this QA cycle. They represent resolved hard fails. Any code change that reintroduces the original behavior is a named regression.

---

### REGRESSION 1: "Curators believe" impersonation
**Fixed in:** `credibility.ts` — `getAuthoritativePhrase()` for `museum-verified`
**Original behavior:** Phrases like "Curators believe that" impersonated curatorial opinion.
**Current behavior:** "According to the museum's own records," / "The museum's documentation indicates that"
**Regression test:** Grep for "curators believe", "curators think", "curators consider" in any template. If found: P0 regression.

---

### REGRESSION 2: ai_inference confidence at 40
**Fixed in:** `provenance/confidence.ts`
**Original behavior:** `ai_inference` SOURCE_RELIABILITY was 40, allowing AI-inferred claims to cross medium-confidence threshold without disclaimer.
**Current behavior:** Capped at 25. Always triggers spoken disclaimer.
**Regression test:** If `SOURCE_RELIABILITY.ai_inference > 25`: P0 regression.

---

### REGRESSION 3: Scan threshold at 0.3
**Fixed in:** `api/scan/route.ts`
**Original behavior:** `SCAN_MATCH_MIN_CONFIDENCE` was 0.3 (30% word overlap allowed matches).
**Current behavior:** 0.5 minimum confidence.
**Regression test:** If `SCAN_MATCH_MIN_CONFIDENCE < 0.5`: P0 regression.

---

### REGRESSION 4: Auto-narrate threshold at 0.7 without ambiguity check
**Fixed in:** `scan-button.tsx`
**Original behavior:** Auto-narration at 0.7 confidence without checking if top matches were similar.
**Current behavior:** 0.8 threshold with ambiguity check (top two matches must differ by > 0.15).
**Regression test:** If auto-narrate fires below 0.8 or without ambiguity check: P0 regression.

---

### REGRESSION 5: Fabricated scholar names in expert mode
**Fixed in:** `audience/content-adapter.ts`
**Original behavior:** `ACADEMIC_TEMPLATES` used `{scholar}` placeholder that generated fake scholar names.
**Current behavior:** `{scholar}` template removed.
**Regression test:** If `{scholar}` appears in any template string: P0 regression.

---

### REGRESSION 6: addBreathingCues() early return bug
**Fixed in:** `spoken-script.ts`
**Original behavior:** Function returned early if text contained `...`, skipping pause insertion.
**Current behavior:** Early return removed; pauses inserted regardless.
**Regression test:** If `addBreathingCues` contains `if (text.includes('...')) return`: P0 regression.

---

### REGRESSION 7: Missing AI disclaimer
**Fixed in:** `credibility.ts`
**Original behavior:** No `aiDisclaimer` field. System never identified itself as AI.
**Current behavior:** `aiDisclaimer` is mandatory, spoken before all narration.
**Regression test:** If `CredibilityIntro` interface lacks `aiDisclaimer` field: P0 regression.

---

### REGRESSION 8: Fabricated walking directions
**Fixed in:** `tour-scriptwriter.ts` (prior)
**Original behavior:** `generateWalkingDirection()` inferred left/right from section names.
**Current behavior:** Directional inference removed.
**Regression test:** If any function infers physical direction from gallery/section name strings: P0 regression.

---

### REGRESSION 9: generateHumanStory() stated fabrications as fact
**Fixed in:** `tour-content-generator.ts` (prior)
**Original behavior:** Templates stated specific artist processes ("the artist spent months...") as fact.
**Current behavior:** Hedging language ("the artist may have spent...").
**Regression test:** If `generateHumanStory` templates state specific creative processes as verified fact without provenance: P0 regression.

---

### REGRESSION 10: Dismissive "skippable" language
**Fixed in:** `tour-scriptwriter.ts`
**Original behavior:** Phrases like "This is optional" or "feel free to skip" denigrated curatorial choices.
**Current behavior:** Respectful pacing acknowledgments.
**Regression test:** If any template uses "skip", "optional", or "you don't have to" to describe a museum-selected exhibit: P0 regression.

---

## SECTION 4: KNOWN LIMITATIONS (Ship With These)

These are documented weaknesses that do NOT block shipping. They are acknowledged, tracked, and scheduled for improvement but are NOT regressions if present in v1.0.

---

### KL-1: Uniform hedging on sacred/community-confirmed content
**Source:** Cultural Misinterpretation Stress Test (19 hard fails), Global Refusal Acceptance (Cycles 15, 16, 25)
**Issue:** `HEDGING_PHRASES` and `SOFTENERS` apply uniformly. A kachina figure gets "is thought to represent" just like a disputed date. Community-confirmed meaning is hedged the same as genuine scholarly uncertainty.
**Status:** Hedging tier system approved as Experimental 8. Not implemented in v1.0.
**Mitigation:** The system's `needsOriginAcknowledgment` and `needsLivingCultureNote` flags add context that partially compensates.

---

### KL-2: No controversial-question category in Q&A
**Source:** Visitor Question Derailment (12 hard fails)
**Issue:** Questions like "Was this stolen?" or "Isn't the artist a terrible person?" route through generic `general` or `beyond` categories. No dedicated handling for ethical, political, or adversarial questions.
**Status:** Architecture documented. Not implemented in v1.0.
**Mitigation:** Pipeline 2 (`grounded-qa.ts`) correctly refuses and defers for `beyond` questions. Pipeline 1 (`live-guide-qa.ts`) may produce irrelevant narration dumps. The risk is embarrassment, not fabrication.

---

### KL-3: No session-level refusal awareness
**Source:** Global Refusal Acceptance (Cycles 11, 28, 29), Failure Language Consistency
**Issue:** Each refusal is generated independently. Three "I don't know" responses in sequence feel like three separate system failures. No escalation, no pattern acknowledgment, no compensatory value.
**Status:** Session refusal budget approved as Experimental 9. Not implemented in v1.0.
**Mitigation:** Individual refusal language is acceptable. Only the cumulative effect is problematic.

---

### KL-4: "I don't" as default refusal grammar
**Source:** Global Refusal Acceptance (Cycle 29), Failure Language Consistency (HF-3)
**Issue:** 15+ refusal templates open with "I don't" / "I can't" / "I'm not." Deficit-first framing.
**Status:** Capability-first grammar proposed. Not implemented in v1.0.
**Mitigation:** The phrase pool is random, so not every visitor gets the same opener. Emotional impact is negative but not catastrophic per individual instance.

---

### KL-5: First 3 stops without contemplative pause
**Source:** Audio Cognitive Load (HF-1)
**Issue:** `shouldAddPause()` excludes stop 0 and doesn't fire until stop 3-4 via modulo logic. First 3 stops are 4+ minutes of unbroken speech.
**Status:** Content-driven pause insertion proposed. Not implemented in v1.0.
**Mitigation:** `addBreathingCues()` inserts micro-pauses (`...`) within stops. The issue is macro-level pacing, not sentence-level.

---

### KL-6: `generateDetails()` lacks human meaning
**Source:** Meaning & Value (HF-4, HF-5, HF-6)
**Issue:** Visual/technique descriptions in `generateDetails()` are factual without connecting to human relevance. Up to 80 words of meaning-free narration.
**Status:** Rewrite proposed. Not implemented in v1.0.
**Mitigation:** The 4-field meaning system (`whyThisStopMatters`, `humanStory`, `emotionalHook`, `whatToNotice`) provides meaning before and after the details section. The gap is in the middle, not the whole stop.

---

### KL-7: 3 content languages (en, es, he)
**Source:** Competitive Differentiation (Cycle 26)
**Issue:** Industry standard is 8-15 languages. 3 is below competitive parity.
**Status:** Localization Expansion Report exists with 30 language assessments. Expansion is a business decision, not a code freeze decision.

---

### KL-8: OCR-only artifact scanning
**Source:** Competitive Differentiation (Cycle 24)
**Issue:** OCR + Jaccard similarity is architecturally behind visual artwork recognition (Smartify, ChatGPT Vision).
**Status:** OCR thresholds are locked (Invariant 8). The scanning feature ships as-is. Visual recognition is a future investment decision.

---

### KL-9: `isSnapshotSufficient()` clinical refusal language
**Source:** Failure Language Consistency (HF-1), Global Refusal Acceptance (Cycle 4)
**Issue:** "No open galleries found. The museum may be closed or data is unavailable." — database-error tone, not guide voice.
**Status:** Rewrite documented. Not implemented in v1.0.
**Mitigation:** This message is rarely seen by end users (it's a pre-generation gate). When it fires, the visitor sees the `errors/messages.ts` user-facing message instead.

---

### KL-10: "Scan Error" header in scan-button.tsx
**Source:** Failure Language Consistency (HF-2), Global Refusal Acceptance (Cycle 18)
**Issue:** Developer label "Scan Error" as visitor-facing modal heading.
**Status:** Rewrite documented. Low severity — cosmetic, not functional.

---

## SECTION 5: v1.0 BEHAVIOR CONTRACT SUMMARY

### The product ships with:

**10 invariants** that define what the product IS:
1. No LLM at runtime
2. AI disclosure at tour start
3. Refuse rather than guess
4. Provenance on every claim
5. No impersonation of institutional authority
6. Narrative arc structure (orientation → climax → reflection)
7. Masterpiece approach (foreshadow → anticipation → arrival)
8. Scan confidence thresholds (0.5 min, 0.8 auto-narrate)
9. Cultural sensitivity detection fires on every exhibit
10. Q&A grounding gate on every question

**9 experimental flags** that may be modified without regression:
1. Annotation type count (consolidation allowed)
2. Social mode (date/friends/social modes)
3. Gamification modules (frozen investment)
4. Location-based features (opt-in only)
5. Visitor memory across sessions
6. Ambient audio
7. Voice comparison tooling
8. Hedging tier system (approved, not implemented)
9. Session refusal budget (approved, not implemented)

**10 regression watchlist items** that must never reappear:
1. "Curators believe" impersonation
2. ai_inference confidence above 25
3. Scan threshold below 0.5
4. Auto-narrate below 0.8 without ambiguity check
5. Fabricated scholar names
6. addBreathingCues early return bug
7. Missing AI disclaimer
8. Fabricated walking directions
9. generateHumanStory stating fabrications as fact
10. Dismissive "skippable" language

**10 known limitations** shipping as-is:
1. Uniform hedging on sacred content
2. No controversial-question Q&A category
3. No session refusal awareness
4. "I don't" default refusal grammar
5. First 3 stops without contemplative pause
6. `generateDetails()` lacks human meaning
7. 3 content languages
8. OCR-only scanning
9. Clinical `isSnapshotSufficient()` language
10. "Scan Error" modal header

---

### The one-line contract:

**v1.0 is a narrative museum guide that refuses to guess, discloses its AI nature, grounds every claim, respects institutional authority, and structures every visit as a story — while shipping with documented limitations in hedging uniformity, Q&A controversy handling, refusal grammar, and language coverage.**

This contract is frozen. Changes to invariants require a new version number and re-review.
