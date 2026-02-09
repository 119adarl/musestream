# TourQA Agent Report

**Generated:** 2026-02-09
**Agent:** TourQAAgent (temporary quality audit)
**Scope:** All tour generation, narration, TTS, and quality gate code

## Summary

| Status | Count |
|--------|-------|
| ✅ Pass | 37 |
| ⚠️ Warning | 0 |
| ❌ Fail | 0 |
| 🔧 Auto-fixed | 0 |
| 📋 Review needed | 5 |
| **Total** | **42** |

> **5 architectural concern(s) need human review.**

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

### 📋 ARCH-01: 4 overlapping tour closing systems

- **File:** `src/lib/`
- **Severity:** REVIEW
- **Details:** Found: journey-closing.ts, meaningful-closing.ts, tour-ending.ts, reflective-conclusion.ts. These have overlapping functionality. Visitors may receive inconsistent endings depending on which code path is used.
- **Suggestion:** Options: (1) Consolidate into reflective-conclusion.ts as the single source. (2) Deprecate older systems with re-exports. (3) Create a dispatcher that picks the best system based on tour mode.

### 📋 ARCH-02: 4 overlapping pacing/adaptation systems

- **File:** `src/lib/`
- **Severity:** REVIEW
- **Details:** Found: pacing-engine.ts, adaptive-pacing.ts, tour-heartbeat.ts, feedback-engine.ts. The new PacingAdaptationEngine was designed to unify these, but the legacy systems still exist and may be called independently.
- **Suggestion:** Options: (1) Migrate all callers to pacing-engine.ts and deprecate others. (2) Have legacy systems delegate to PacingAdaptationEngine internally. (3) Document which system is authoritative and remove others.

### ✅ ARCH-03: Museum data providers: multiple

- **File:** `src/lib/providers/index.ts`
- **Severity:** PASS
- **Details:** Only the Art Institute of Chicago has a live data provider. All other museums rely on static data or the world-museums database (metadata only, no exhibit details).

### 📋 ARCH-04: tour-content-generator.ts is very large (6388 lines)

- **File:** `src/lib/tour-content-generator.ts`
- **Severity:** REVIEW
- **Details:** This file may be difficult to maintain. Consider splitting by responsibility.
- **Suggestion:** Options: (1) Extract gallery-title transforms into their own module. (2) Move spoken-content generation to spoken-script.ts. (3) Split by tour mode (highlights, deep, chill).

### 📋 ARCH-05: tour-planner.ts is very large (3701 lines)

- **File:** `src/lib/tour-planner.ts`
- **Severity:** REVIEW
- **Details:** Stage 1 planner has grown significantly with narrative features.
- **Suggestion:** Options: (1) Extract theme scoring into tour-themes.ts. (2) Move environment detection into its own module. (3) Extract walking commentary generation.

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