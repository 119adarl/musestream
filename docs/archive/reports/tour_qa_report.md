# TourQA Agent Report

**Generated:** 2026-02-09
**Agent:** TourQAAgent (temporary quality audit)
**Scope:** All tour generation, narration, TTS, and quality gate code

## Summary

| Status | Count |
|--------|-------|
| ✅ Pass | 41 |
| ⚠️ Warning | 0 |
| ❌ Fail | 0 |
| 🔧 Auto-fixed | 0 |
| 📋 Review needed | 1 |
| **Total** | **42** |

> **1 architectural concern(s) need human review.** (ARCH-01 resolved 2026-02-10, ARCH-02 resolved 2026-02-10, ARCH-04/05 resolved 2026-02-10)

---

## 1. Tour Generation Logic

### ✅ GEN-01: Constraint enforcement wired into planTour

- **File:** `src/lib/tour-planner.ts`
- **Severity:** PASS
- **Details:** planTour calls enforceConstraints() before returning the tour.

### ✅ GEN-02: Dramatic reorder present

- **File:** `src/lib/tour-planner.ts`
- **Severity:** PASS
- **Details:** dramaticReorder() places strongest pieces in climax zone.

### ✅ GEN-03: Minimum stops enforced (MIN_STOPS=6)

- **File:** `src/lib/tour-quality-gate.ts`
- **Severity:** PASS
- **Details:** Quality gate rejects tours with fewer than 6 stops.

### ✅ GEN-04: Two-stage pipeline (planner + scriptwriter) implemented

- **File:** `src/lib/two-stage-tour.ts`
- **Severity:** PASS
- **Details:** generateTwoStageTour separates planning from script writing.

### ✅ GEN-05: Live museum refresh gate active

- **File:** `src/app/api/tour/generate/route.ts`
- **Severity:** PASS
- **Details:** Tour generation calls refreshMuseumData() before proceeding.

### ✅ GEN-06: Freshness certificate in API response

- **File:** `src/app/api/tour/generate/route.ts`
- **Severity:** PASS
- **Details:** GenerateTourResponse includes freshness data.

### ✅ GEN-07: Narrative continuity scoring present

- **File:** `src/lib/tour-scriptwriter.ts`
- **Severity:** PASS
- **Details:** writeScripts() scores tours for narrative coherence.

## 2. Narrative Scripting Quality

### ✅ NAR-01: Story-first validation enforced

- **File:** `src/lib/tour-scriptwriter.ts`
- **Severity:** PASS
- **Details:** Scripts are checked to ensure they don't start with object names.

### ✅ NAR-02: Four-beat narrative structure defined

- **File:** `src/lib/narrative-engine.ts`
- **Severity:** PASS
- **Details:** NarrativeBeats requires hook, conflict, connection, reflection for each stop.

### ✅ NAR-03: Walking commentary generator present

- **File:** `src/lib/tour-planner.ts`
- **Severity:** PASS
- **Details:** Each stop (after the first) gets passingBy, narrativeBridge, and lookFor commentary.

### ✅ NAR-04: Orientation step required before first object

- **File:** `src/lib/tour-planner.ts`
- **Severity:** PASS
- **Details:** No tour begins with object commentary.

### ✅ NAR-05-spoken-script.ts: Generic phrase pattern "\bnotice\s+the\s+details\b" found (1×)

- **File:** `src/lib/spoken-script.ts` (line 2369)
- **Severity:** PASS
- **Details:** Found in detection/rejection patterns (OK).

### ✅ NAR-06: Textbook-style detection present

- **File:** `src/lib/tour-scriptwriter.ts`
- **Severity:** PASS
- **Details:** Scripts are checked for academic phrasing and rejected if textbook-like.

### ✅ NAR-07: Reflective conclusion generator present

- **File:** `src/lib/reflective-conclusion.ts`
- **Severity:** PASS
- **Details:** Tours end with arc recap, human connection, exhibit teaser, and personal reflection.

### ✅ NAR-08: Transition generation between stops

- **File:** `src/lib/tour-planner.ts`
- **Severity:** PASS
- **Details:** Each stop has transitionFromPrevious and transitionToNext.

## 3. TTS Integration

### ✅ TTS-01: Neural TTS Only policy defined

- **File:** `src/lib/tts/types.ts`
- **Severity:** PASS
- **Details:** APPROVED_TTS_PROVIDERS and FORBIDDEN_TTS_PROVIDERS lists are defined.

### ✅ TTS-02: Browser TTS gated to dev-only

- **File:** `src/lib/tts/tts-service.ts`
- **Severity:** PASS
- **Details:** ALLOW_BROWSER_TTS_FALLBACK is false unless NODE_ENV=development AND ALLOW_BROWSER_TTS_DEV=true.

### ✅ TTS-03-page.tsx: speakBrowserTTS properly stubbed

- **File:** `src/app/start/page.tsx`
- **Severity:** PASS
- **Details:** Legacy speakBrowserTTS function exists but is a no-op stub with FORBIDDEN warning.

### ✅ TTS-03-page.tsx: speakBrowserTTS properly stubbed

- **File:** `src/app/visit/page.tsx`
- **Severity:** PASS
- **Details:** Legacy speakBrowserTTS function exists but is a no-op stub with FORBIDDEN warning.

### ✅ TTS-04: ElevenLabs Neural provider implemented

- **File:** `src/lib/tts/elevenlabs-neural.ts`
- **Severity:** PASS
- **Details:** ElevenLabsNeuralProvider supports SSML synthesis with stability/similarity controls.

### ✅ TTS-05: HuggingFace fallback provider available

- **File:** `src/lib/tts/huggingface-provider.ts`
- **Severity:** PASS
- **Details:** Open-source neural TTS with multi-model failover.

### ✅ TTS-06: Guide character voice system present

- **File:** `src/lib/tts/guide-characters.ts`
- **Severity:** PASS
- **Details:** Multiple voice personas (professional, storyteller, warm, enthusiastic) with per-character SSML styles.

### ✅ TTS-08: Audio quality gate implemented

- **File:** `src/lib/tts/audio-quality-gate.ts`
- **Severity:** PASS
- **Details:** Checks tempo variation, pause distribution, emphasis coverage, pitch/loudness variation.

### ✅ TTS-09: Humanity check for TTS output

- **File:** `src/lib/tts/humanity-check.ts`
- **Severity:** PASS
- **Details:** validateBeforePlay() ensures audio sounds human before playback.

### ✅ TTS-10: Voice TTS API uses neural providers

- **File:** `src/app/api/voice/tts/route.ts`
- **Severity:** PASS
- **Details:** API route invokes approved neural TTS providers.

### ✅ TTS-11: Longform chunking for 45–90s narration

- **File:** `src/lib/tts/longform-chunking.ts`
- **Severity:** PASS
- **Details:** Prevents sentence-by-sentence chunking that causes robotic cadence.

## 4. Quality Gates & Validation

### ✅ QA-01: Tour quality gate with spatial/narrative checks

- **File:** `src/lib/tour-quality-gate.ts`
- **Severity:** PASS
- **Details:** Checks: SPATIAL_JUMP=true, FAMOUS_FIRST=true, STARTS_MID_MUSEUM=true, OFF_SPINE=true.

### ✅ QA-02: Five-constraint enforcement system

- **File:** `src/lib/tour-constraints.ts`
- **Severity:** PASS
- **Details:** Validates geographic progression, theme progression, backtracking, distance, and informational impact.

### ✅ QA-03: Per-stop and per-tour script validation

- **File:** `src/lib/tour-scriptwriter.ts`
- **Severity:** PASS
- **Details:** Checks story-first, word count, short sentences, naturalness, and textbook score.

### ✅ QA-04: Narrative arc validation present

- **File:** `src/lib/tour-validation.ts`
- **Severity:** PASS
- **Details:** Validates theme, narrative positions, and stop quality.

### ✅ QA-05: TTS quality gate blocks builds

- **File:** `package.json`
- **Severity:** PASS
- **Details:** prebuild script runs tts:quality-gate before production builds.

## 6. Stop Content Quality

### ✅ STOP-01: RichTourStop schema: 5/5 required fields

- **File:** `src/types/tour-stop.ts`
- **Severity:** PASS
- **Details:** All required fields present: storyHook, context, whyItMattersNow, guideScriptSSML, navigationInstruction.

### ✅ STOP-02: Minimum script words: 110 (need ≥ 110 for 45s narration)

- **File:** `src/lib/tour-quality-gate.ts`
- **Severity:** PASS
- **Details:** Enforces ~45 seconds minimum narration per stop.

### ✅ STOP-03: Guide scripts use SSML prosody

- **File:** `src/lib/tour-scriptwriter.ts`
- **Severity:** PASS
- **Details:** wrapSSML() and enrichSSML() ensure all scripts have proper <speak>, <break>, <prosody>, and <emphasis> tags.

### ✅ STOP-04: Stops use exhibit data from museum sources

- **File:** `src/lib/two-stage-tour.ts`
- **Severity:** PASS
- **Details:** ExhibitData includes galleryLocation, description, artist, period from live/DB sources.

### ✅ STOP-05: Navigation instructions required per stop

- **File:** `src/types/tour-stop.ts`
- **Severity:** PASS
- **Details:** Each stop has navigationInstruction (how to get there) and sectionHint (gallery name).

## 5. Architectural Concerns (Review Required)

### ✅ ARCH-01: 4 overlapping tour closing systems — RESOLVED

- **File:** `src/lib/tour-closing-dispatcher.ts` (canonical), `src/lib/reflective-conclusion.ts`, `src/lib/journey-closing.ts`, `src/lib/meaningful-closing.ts`, `src/lib/tour-ending.ts`
- **Severity:** PASS (was REVIEW)
- **Resolution:** All four closing systems now route through a single canonical dispatcher:
  1. **`tour-closing-dispatcher.ts`** — The canonical `generateUnifiedClosing()` function. Produces a consistent `UnifiedClosing` shape with: reflective conclusion, personalized moment, human connection, after-you-leave, wander suggestion, and guide signature.
  2. **`reflective-conclusion.ts`** — Primary content generator. Used internally by the dispatcher for arc-aware, stop-referencing text. Still used at generation time by `tour-scriptwriter.ts`.
  3. **`journey-closing.ts`** — Deprecated for runtime use. Still used at generation time by `narrative-first-builder.ts` for the last stop's transition text.
  4. **`meaningful-closing.ts`** — Deprecated. `TourClosing` UI component now uses the unified dispatcher instead.
  5. **`tour-ending.ts`** — Deprecated and unused (dead code, no imports found).
  6. **Visit page** (`src/app/visit/page.tsx`) `handleFinishTour` now uses `generateUnifiedClosing()` with runtime personalization from the pacing engine (lingered stops, loved stops, engagement profile, question count, duration).
  7. **`TourClosing` component** (`src/components/tour-closing.tsx`) now uses the unified dispatcher, converting legacy `TourJourney` into `ClosingContext`.
  8. **Personalization**: Closings reference actual stops (first/climax/last), acknowledge lingered/loved stops, adapt to engagement profile (curious, contemplative, hurried), and respect credibility rules (no museum-endorsement language).
  9. **77 regression tests** validate all output fields, personalization, language support (en/es/he), credibility compliance, and structural consistency.
- **Date resolved:** 2026-02-10

### ✅ ARCH-02: 4 overlapping pacing/adaptation systems — RESOLVED

- **File:** `src/lib/pacing-engine.ts` (canonical), `src/lib/adaptive-pacing.ts`, `src/lib/tour-heartbeat.ts`, `src/lib/feedback-engine.ts`
- **Severity:** PASS (was REVIEW)
- **Resolution:** All four systems now route through a single source of truth:
  1. **`pacing-engine.ts`** — The canonical `PacingAdaptationEngine`. All signal ingestion, heartbeat milestones, feedback tracking, and pacing output live here.
  2. **`adaptive-pacing.ts`** — Deprecated delegation wrapper. All exported functions (`recordStopVisit`, `recordQuestion`, etc.) internally create and use `PacingAdaptationEngine` instances.
  3. **`tour-heartbeat.ts`** — Deprecated delegation wrapper. `TourHeartbeat` class wraps `PacingAdaptationEngine` and converts outputs to legacy `HeartbeatSignal` format.
  4. **`feedback-engine.ts`** — Deprecated delegation wrapper. `createFeedbackEngine()` returns a `FeedbackEngine` that delegates all operations to `PacingAdaptationEngine`.
  5. **Visit page** (`src/app/visit/page.tsx`) uses `usePacing()` hook exclusively. Engine's `voicePacing` output is synced to `useTour`'s TTS pipeline via `setTourPacing`. Depth level syncs via `getDepthHint`.
  6. **Legacy hooks** (`use-heartbeat.ts`, `use-feedback.ts`, `use-adaptive-pacing.ts`, `use-pacing-adaptation.ts`) are all marked `@deprecated` and are not imported by any live code.
  7. **98 regression tests** (36 engine + 62 unified) verify no behavior regression.
- **Date resolved:** 2026-02-10

### ✅ ARCH-03: Museum data providers: multiple

- **File:** `src/lib/providers/index.ts`
- **Severity:** PASS
- **Details:** Only the Art Institute of Chicago has a live data provider. All other museums rely on static data or the world-museums database (metadata only, no exhibit details).

### ✅ ARCH-04: tour-content-generator.ts is very large (6388 lines) — RESOLVED

- **File:** `src/lib/content/` (6 modules), barrel at `src/lib/tour-content-generator.ts`
- **Severity:** PASS (was REVIEW)
- **Resolution:** The 6,425-line monolith has been split into 6 cohesive modules under `src/lib/content/`:
  1. **`content-types.ts`** (~860 lines) — All types, interfaces, constants, and policy documentation.
  2. **`content-pacing.ts`** (~430 lines) — Tour pacing rules, phase determination, validation, and content adjustment.
  3. **`content-closing.ts`** (~250 lines) — Tour closing generation and validation.
  4. **`content-ssml.ts`** (~930 lines) — SSML utilities, narration creation, gallery narration policy enforcement.
  5. **`content-narration.ts`** (~3,530 lines) — Object anchoring, narrative transitions, human stories, conflict detection, silence, meaning-first narration, emotional tone, and `generateRichTourContent()`.
  6. **`content-quality.ts`** (~420 lines) — Tour quality checking, rejection reasons, and regeneration logic.
  - **Barrel:** `src/lib/content/index.ts` aggregates all sub-modules. `src/lib/tour-content-generator.ts` re-exports from the barrel — all existing import paths continue to work unchanged.
  - **74 unit tests** validate pacing phase determination, pacing config, gallery narration violation detection, gallery title transformation, SSML utilities, and barrel re-export integrity.
- **Date resolved:** 2026-02-10

### ✅ ARCH-05: tour-planner.ts is very large (3701 lines) — RESOLVED

- **File:** `src/lib/planner/` (7 modules), barrel at `src/lib/tour-planner.ts`
- **Severity:** PASS (was REVIEW)
- **Resolution:** The 10,818-line monolith has been split into 7 cohesive modules under `src/lib/planner/`:
  1. **`planner-types.ts`** (~960 lines) — All types, interfaces, and constants (ExhibitData, PlannedStop, PlannedTour, etc.).
  2. **`planner-themes.ts`** (~510 lines) — Theme library, reflective closing generators, personal takeaway templates, phase determination, and narrative role assignment.
  3. **`planner-narrative.ts`** (~1,880 lines) — Story threads, guide asides, rhythm profiles, memory anchors, intentional silence, existential context, temporal modulation, implicit personalization, negative guidance, guide vulnerability, and visitor identity mirroring.
  4. **`planner-structure.ts`** (~2,030 lines) — Post-visit continuity, three-act structure, guide memory references, inflection moments, cognitive load profiles, imagination prompts, temporal immediacy, guide confidence, and attention resets.
  5. **`planner-enrichment.ts`** (~1,770 lines) — Unresolved threads, micro stories, contrast stops, hidden detail moments, guide presence, agency moments, emotional intent, sensory cues, curiosity setup, and vivid detail extraction.
  6. **`planner-generation.ts`** (~1,690 lines) — Guide intuition/thinking generation, meaning layers, environment awareness/adjustment, curator insights, adaptive closing loops, interactive engagement prompts, and reflective check-ins.
  7. **`planner-main.ts`** (~2,000 lines) — Theme scoring, climax context, dramatic reordering, walking commentary, orientation generation, tour modes, and the main `planTour()` function.
  - **Barrel:** `src/lib/planner/index.ts` aggregates all sub-modules. `src/lib/tour-planner.ts` re-exports from the barrel — all existing import paths continue to work unchanged.
  - All existing tests (175 across pacing engine, unified pacing, and closing dispatcher) pass with zero regressions.
- **Date resolved:** 2026-02-10

### 📋 ARCH-06: Two parallel tour building systems

- **File:** `src/lib/`
- **Severity:** REVIEW
- **Details:** narrative-first-builder.ts and tour-planner.ts both build tours but with different approaches. The generate API has fallback logic between them.
- **Suggestion:** Options: (1) Converge into a single pipeline with the best of both. (2) Clearly document when each is used (e.g., narrative-first for static, planner for DB). (3) Phase out the older one.

---

## Next Steps

2. **Review architectural concerns** (📋 REVIEW) — these need human judgment.
4. **Re-run this agent** after fixes to verify resolution.
5. **Remove TourQAAgent** once all findings are resolved.

---
*Generated by TourQAAgent — temporary quality audit tool*