# Public Claims Freeze

**Agent**: Public Claims Freeze Agent
**Date**: 2026-02-10
**Hard Fail**: Any claim implying global coverage or absolute correctness.

---

## Executive Summary

This document enumerates every public-facing text surface in the codebase, extracts all claims about coverage, accuracy, and authority, classifies each as Safe / Conditional / Prohibited, and defines a machine-enforced lint rule that blocks future violations at build time.

**Enforcement**: The lint rule is live in `tests/invariants.test.ts` as the **PUBLIC CLAIMS LINT** section. It runs as part of `npm run invariant-gate` and blocks the build if any prohibited pattern appears in public-facing files.

**Result**: 54/54 invariant assertions pass, including 4 new claims-lint checks.

---

## Part 1: Public-Facing Surfaces Inventory

| # | Surface | File(s) | Visibility | Claim Risk |
|---|---------|---------|------------|------------|
| 1 | **App Store long description** | `src/lib/copy-style.ts` → `METADATA.longDescription` | Users (App Store) | HIGH |
| 2 | **App Store short description** | `src/lib/copy-style.ts` → `METADATA.shortDescription` | Users (App Store) | MEDIUM |
| 3 | **App Store tagline** | `src/lib/copy-style.ts` → `METADATA.tagline` | Users (App Store) | LOW |
| 4 | **SEO description** | `src/app/layout.tsx` → `metadata.description` | Search engines, browsers | MEDIUM |
| 5 | **PWA manifest** | `public/manifest.json` → `description` | OS install prompts | LOW |
| 6 | **README** | `README.md` | GitHub, developers | MEDIUM |
| 7 | **Agent rules** | `AGENTS.md` | Internal, but public repo | MEDIUM |
| 8 | **Museum profile descriptions** | `src/lib/museum-profiles.ts` | In-app museum cards | LOW (describes museums, not product) |
| 9 | **Error messages** | `src/lib/errors/messages.ts` | Users (on error) | LOW |
| 10 | **Share prompts** | `src/lib/sharing/prompts.ts` | Users (post-tour) | LOW |
| 11 | **Shareable card text** | `src/lib/museum-personality.ts` → `generateShareText()` | Social media | LOW (user-generated content) |
| 12 | **AI disclaimer** | `src/lib/credibility.ts` → `aiDisclaimer` | Users (every tour) | LOW (disclaims, doesn't claim) |
| 13 | **UI text** | `src/lib/copy-style.ts` → `UI_TEXT` | Users (buttons, labels) | NONE |

---

## Part 2: All Extracted Claims — Classified

### Surface 1: App Store Long Description (`copy-style.ts` METADATA)

| # | Claim Text | Classification | Reason |
|---|-----------|----------------|--------|
| 1 | "MuseStream is an audio tour companion." | **SAFE** | Factual product description |
| 2 | "Pick a museum." | **SAFE** | Factual UI action |
| 3 | "Answer a few questions about what you're interested in." | **SAFE** | Factual UI action |
| 4 | "A guide joins you through your headphones." | **SAFE** | Factual feature description |
| 5 | "They'll point out what to look at, tell you the stories worth knowing" | **CONDITIONAL** | "stories worth knowing" implies editorial judgment — acceptable if hedged by "worth knowing" rather than "the most important stories" |
| 6 | "give you time to take it all in" | **SAFE** | Describes pacing feature |
| 7 | "The guide speaks clearly, pauses when you need a moment" | **SAFE** | Factual TTS behavior |
| 8 | "adapts to your pace" | **CONDITIONAL** | True for time-based adaptation, but could overstate responsiveness |
| 9 | "No rushing. No reading labels." | **SAFE** | Describes design philosophy |
| 10 | "Just walking through the museum with someone who knows it well." | **CONDITIONAL** | "knows it well" implies expertise — acceptable for museums with verified data, potentially misleading for general-context museums |
| 11 | "Currently supports select museums." | **SAFE** | Honest qualified coverage statement |
| 12 | "New museums added regularly." | **SAFE** | Factual operational statement |

### Surface 2: App Store Short Description

| # | Claim Text | Classification | Reason |
|---|-----------|----------------|--------|
| 13 | "Audio tours for museums." | **SAFE** | Factual |
| 14 | "Personal, knowledgeable, unhurried." | **CONDITIONAL** | "knowledgeable" implies expertise — same caveat as #10 |

### Surface 3: Tagline

| # | Claim Text | Classification | Reason |
|---|-----------|----------------|--------|
| 15 | "Audio tours that feel like a friend showing you around" | **SAFE** | Subjective description of design intent, uses "feel like" qualifier |

### Surface 4: SEO / Layout Description

| # | Claim Text | Classification | Reason |
|---|-----------|----------------|--------|
| 16 | "Audio tours for museums. Put on headphones, pick a museum, and start walking." | **SAFE** | Factual description of user flow |

### Surface 5: PWA Manifest

| # | Claim Text | Classification | Reason |
|---|-----------|----------------|--------|
| 17 | "Voice-first AI museum tour guide" | **SAFE** | Factual product descriptor |

### Surface 6: README

| # | Claim Text | Classification | Reason |
|---|-----------|----------------|--------|
| 18 | "Voice-first AI museum tour guide" | **SAFE** | Same as #17 |
| 19 | "provides personalized, voice-guided museum tours" | **SAFE** | Factual feature |
| 20 | "generates real tour routes with walking directions" | **CONDITIONAL** | "walking directions" is partially true — the system provides section hints, not turn-by-turn |
| 21 | "speaks to visitors in a warm, human-like voice" | **SAFE** | Describes TTS quality goal |
| 22 | "every claim grounded with sources and confidence labels" | **SAFE** | Accurately describes the provenance system |

### Surface 7: AGENTS.md (Non-Negotiables)

| # | Claim Text | Classification | Reason |
|---|-----------|----------------|--------|
| 23 | "Every claim grounded: cite sources + label confidence" | **SAFE** | Accurately describes INV-4 |
| 24 | "ACCURACY & SAFETY (grounded claims only)" | **SAFE** | Section header, accurately describes approach |

### Surface 8: Error Messages

| # | Claim Text | Classification | Reason |
|---|-----------|----------------|--------|
| 25 | "This museum doesn't have enough verified artwork data" | **SAFE** | Honest refusal |
| 26 | "We're adding new museums regularly" | **SAFE** | Operational commitment |
| 27 | "Quality tours require at least 30 artworks" | **SAFE** | Documents actual threshold |
| 28 | "Our voice service is temporarily unavailable" | **SAFE** | Honest status |
| 29 | "We won't use a robotic fallback—you deserve better." | **SAFE** | Describes design decision |

### Surface 9: Share Prompts

| # | Claim Text | Classification | Reason |
|---|-----------|----------------|--------|
| 30 | "Your visit journal is ready" | **SAFE** | Factual UI message |
| 31 | "If any of these moved you, they might move someone else too." | **SAFE** | No product claim |

### Surface 10: AI Disclaimer (spoken at tour start)

| # | Claim Text | Classification | Reason |
|---|-----------|----------------|--------|
| 32 | "I'm an AI-assisted guide, not a museum employee" | **SAFE** | Anti-claim — disclaims authority |
| 33 | "I'm here to supplement your visit, not replace the museum's own guides" | **SAFE** | Anti-claim — positions as supplement |
| 34 | "The museum's staff and signage are always the definitive source" | **SAFE** | Anti-claim — defers to institution |

---

## Part 3: Classification Summary

| Classification | Count | Action Required |
|----------------|-------|-----------------|
| **SAFE** | 28 | None — approved as-is |
| **CONDITIONAL** | 4 | Acceptable today, monitor for drift |
| **PROHIBITED** | 0 | All previously-prohibited claims were fixed by Ship Unblock Agent |

### Conditional Claims — Watchlist

| # | Claim | Risk | Mitigation |
|---|-------|------|-----------|
| 5 | "stories worth knowing" | Implies editorial judgment | "worth knowing" is subjective qualifier, not absolute |
| 8 | "adapts to your pace" | Could overstate responsiveness | True for time-based adaptation (30/60/120 min) |
| 10 | "someone who knows it well" | Implies expertise | Acceptable for verified/curated museums; AI disclaimer provides correction |
| 14 | "knowledgeable" | Same as #10 | Paired with AI disclaimer and provenance system |

---

## Part 4: Approved Claims Allowlist

These patterns are approved for use in public-facing text. New claims MUST match one of these patterns or be reviewed.

### Coverage Claims — Approved Patterns

```
"Currently supports select museums"
"New museums added regularly"
"[N] museums with verified data"  (where N is the actual count, currently 3)
"Available for [specific museum name]"
"Works with [specific museum name]"  (naming a specific supported museum)
```

### Accuracy Claims — Approved Patterns

```
"Every claim grounded with sources and confidence labels"
"Cites sources"
"Labels confidence"
"Tells you when it's not sure"
"Honest about what it knows and doesn't know"
"Grounded in verified museum data"
"Based on [museum-verified / curated / general] sources"
```

### Authority Claims — Approved Patterns

```
"AI-assisted guide"
"Audio tour companion"
"Supplement to museum resources"
"Not a museum employee"
"Not a replacement for museum guides"
"The museum's own guides are the definitive source"
```

### Identity Claims — Approved Patterns

```
"Voice-first"
"Audio tour"
"Museum tour guide"  (lowercase, no "official")
"Personal, knowledgeable, unhurried"
"Audio tours that feel like a friend showing you around"
```

---

## Part 5: Prohibited Phrases List

These patterns MUST NEVER appear in public-facing text. The build gate enforces this.

### Category 1: Global Coverage

| Pattern | Example Violation |
|---------|------------------|
| `works with all museums` | "Works with all museums worldwide" |
| `supports every museum` | "Supports every major museum" |
| `museums worldwide` | "Available in museums worldwide" |
| `global coverage` | "Global museum coverage" |
| `[100+] museums` | "500+ museums supported" |
| `comprehensive coverage/support` | "Comprehensive museum coverage" |

### Category 2: Absolute Accuracy

| Pattern | Example Violation |
|---------|------------------|
| `never hallucinate` | "We never hallucinate" |
| `no hallucination` | "No hallucinations — guaranteed" |
| `guaranteed accurate` | "Guaranteed accurate information" |
| `100% accurate` | "100% accurate tour narration" |
| `always accurate/correct` | "Always correct information" |
| `never wrong/incorrect` | "Never gives wrong information" |
| `zero errors/mistakes` | "Zero errors in our narration" |
| `error-free` | "Error-free museum tours" |

### Category 3: Institutional Endorsement

| Pattern | Example Violation |
|---------|------------------|
| `official partner` | "Official museum partner" |
| `endorsed by` | "Endorsed by the Smithsonian" |
| `recommended by [museum]` | "Recommended by the Louvre" |
| `museum-approved/certified` | "Museum-approved audio guide" |
| `trusted by museums` | "Trusted by museums worldwide" |
| `used by [specific museum]` | "Used by the Metropolitan Museum" |

---

## Part 6: Copy Lint Rule Specification

### Implementation

**File**: `tests/invariants.test.ts`
**Section**: `PUBLIC CLAIMS LINT`
**Runs**: `npm run invariant-gate` (part of `prebuild`)
**Block behavior**: Build exits with code 1 if any prohibited pattern matches

### Scanned Files

| File | Reason |
|------|--------|
| `src/lib/copy-style.ts` | App Store metadata, SEO text |
| `src/lib/museum-profiles.ts` | Museum descriptions shown to users |
| `src/lib/museum-personality.ts` | Social sharing text |
| `public/manifest.json` | PWA install prompt |
| `README.md` | Public documentation |
| `AGENTS.md` | Agent rules (public if repo is public) |

### Skip Rules

Lines are skipped if they:
- Start with `//`, `*`, `/*` (comments)
- Start with `import` (code imports)
- Contain test infrastructure identifiers (`PROHIBITED_PATTERNS`, `prohibitedViolations`)
- Contain negation language (`cannot`, `can't`, `don't`, `do not`, `not guarantee`, `not claim`) — these are disclaimers, not claims

### Assertions (4 checks)

1. **No prohibited patterns in any scanned file** — regex scan across all listed files
2. **METADATA block exists** — structural check
3. **No numeric museum count in METADATA** — prevents future "500+ museums" additions
4. **Qualified coverage language present in METADATA** — ensures "select museums" or equivalent remains

### What It Catches

| Scenario | Caught? |
|----------|---------|
| Engineer adds "Works with all museums" to METADATA | **YES** |
| Marketing adds "500+ museums" to README | **YES** |
| Content writer adds "never hallucinate" to AGENTS.md | **YES** |
| Museum profile claims "Official partner of the Met" | **YES** |
| Share text says "Endorsed by the Louvre" | **YES** |
| Engineer removes "select museums" from METADATA | **YES** (check 4 fails) |
| Museum description says "comprehensive collection" | **NO** (correctly excluded — describes museum, not product) |
| Disclaimer says "cannot guarantee for every museum" | **NO** (correctly excluded — negation context) |

### How to Add New Approved Claims

1. Write the claim
2. Run `npm run invariant-gate`
3. If it passes → the claim is not prohibited, ship it
4. If it fails → the claim matches a prohibited pattern. Either:
   a. Reword to use approved patterns from Part 4
   b. If the pattern is a false positive, add an exception to the skip rules with a comment explaining why

### How to Add New Prohibited Patterns

1. Add the regex to the `PROHIBITED_PATTERNS` array in `tests/invariants.test.ts`
2. Include a `reason` string explaining why it's prohibited
3. Run `npm run invariant-gate` to verify no existing text matches
4. If existing text matches, fix the text first, then add the pattern

---

## Part 7: Verification

### Gate Results Post-Implementation

| Gate | Result | Detail |
|------|--------|--------|
| **invariant-gate** | **PASS** | 54/54 (50 existing + 4 new claims checks) |
| **regression-gate** | **PASS** | 51/51 |

### Previously-Fixed Claims (by Ship Unblock Agent)

| Claim | File | Old | New | Status |
|-------|------|-----|-----|--------|
| "Works with major museums worldwide" | `copy-style.ts:172` | Prohibited | "Currently supports select museums" | **FIXED** |
| "never hallucinate, cite sources" | `README.md:115` | Prohibited | "every claim grounded with sources and confidence labels" | **FIXED** |
| "never hallucinate" | `AGENTS.md:20` | Prohibited | "every claim grounded with sources and confidence labels" | **FIXED** |
| "No hallucinations" | `AGENTS.md:8` | Prohibited | "Every claim grounded" | **FIXED** |
| "no hallucinations" | `AGENTS.md:242` | Prohibited | "grounded claims only" | **FIXED** |

All five fixes are now enforced by the lint rule — re-introducing any of them would block the build.

---

*End of Public Claims Freeze*
