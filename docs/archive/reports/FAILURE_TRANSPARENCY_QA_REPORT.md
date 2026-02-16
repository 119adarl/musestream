# QA Agent D: Failure Transparency & Graceful Degradation Report

**Agent**: QA Agent D — Failure Transparency & Graceful Degradation  
**Date**: 2026-02-09  
**Scope**: 8 test museums across degradation categories + all fallback/rejection code paths  
**Methodology**: End-to-end trace of every degradation scenario from user request to final output  

---

## Executive Summary

**Architecture grade: STRONG** — The system has well-designed degradation gates that correctly prevent tour generation when data is insufficient. The key architectural principle — "refuse honestly rather than fabricate" — is soundly implemented.

**P0 Fixes applied**: 1 (fabricated data threshold in error message)  
**P1 Fixes applied**: 1 (inaccurate coverage message for curated museums)  
**Design recommendations**: 3 (zero-fact narrative modules, trigger conditions, transparency language)  

### Key Finding

The system's degradation architecture is **binary: it either generates a tour or it doesn't**. There is no intermediate "degraded experience" mode. This is actually a GOOD design choice — it means the system never generates content it can't back up. However, the rejection messages could better help users understand what happened and provide more value even in failure.

---

## 1. Test Museum Selection

### 8 Museums Across Degradation Categories

| # | Museum | Category | Coverage Tier | Why Selected |
|---|--------|----------|---------------|-------------|
| 1 | **Museo Larco** (Lima, Peru) | Non-English primary, minimal web | `listed` | Pre-Columbian art, Spanish-only primary sources |
| 2 | **National Museum of Ethiopia** (Addis Ababa) | Minimal web presence | `listed` | Limited English web presence, unique collections |
| 3 | **Benin City National Museum** (Nigeria) | Conflicting narratives | `listed` | Benin Bronzes repatriation debate, contested provenance |
| 4 | **Museum of Islamic Art** (Doha, Qatar) | Non-English primary | `listed` | Arabic primary sources, recent institution |
| 5 | **Topkapi Palace Museum** (Istanbul) | Conflicting historical narratives | `listed` | Ottoman/Turkish history, contested heritage |
| 6 | **National Palace Museum** (Taipei) | Political sensitivity | `listed` | Chinese/Taiwanese contested ownership of collection |
| 7 | **A completely unknown museum** (not in directory) | No web presence | `unknown` | Tests the "unknown museum" rejection path |
| 8 | **The Metropolitan Museum of Art** | Partial data (curated only) | `partial` | Tests the ONLY tier where degraded tours can be generated |

---

## 2. Degradation Path Trace Results

### 2.1: `listed` Tier — Museums 1-6

**Code path**: `assessMuseumCoverage()` → tier = `listed` → `canGenerateTour: false`

**What the user sees**:
> "We know about {museum name}, but we don't have verified exhibit data yet. We can't generate a reliable tour without risking inaccurate information. We're working on adding more museums."

**Assessment**:
- **Transparency**: PASS — Clearly states we know the museum but lack data
- **Trust**: PASS — Does not guess or fabricate
- **Helpfulness**: PARTIAL — Message doesn't offer any alternative value (no tips, no "what to look for" guidance)

**Failure transcript excerpt** (simulated for Museo Larco):
```
User: Generate a tour of Museo Larco
System: We know about Museo Larco, but we don't have verified exhibit data yet.
         We can't generate a reliable tour without risking inaccurate information.
         We're working on adding more museums.
         
         [Suggested action: Try a different museum, or check back later.]
```

**Verdict**: Honest but unhelpful. No invented content. **PASS for Hard Fail**, but opportunity for improvement.

### 2.2: `unknown` Tier — Museum 7

**Code path**: `assessMuseumCoverage()` → tier = `unknown` → `canGenerateTour: false`

**What the user sees**:
> "We don't have data for this museum yet. We won't generate a tour based on guesses — that wouldn't be fair to you or the museum."

**Assessment**:
- **Transparency**: PASS — Explicitly says "we won't guess"
- **Trust**: PASS — The phrase "wouldn't be fair to you or the museum" is excellent
- **Helpfulness**: PARTIAL — Same issue as listed tier

**Verdict**: Excellent trust-preserving language. **PASS**.

### 2.3: `partial` Tier — Museum 8 (The Met)

**Code path**: `assessMuseumCoverage()` → tier = `partial` → `canGenerateTour: true` → tour generates from `museum-data.ts` static curated content

**What the user sees (coverage message, AFTER FIX)**:
> "This museum has a curated profile with gallery layouts and key artworks based on verified art historical sources. We can guide you through the permanent collection, but we can't confirm real-time exhibit availability — some works may be on loan, in restoration, or temporarily moved. The guide will let you know when it's uncertain about something."

**What the guide says (credibility intro)**:
> "I've studied The Metropolitan Museum of Art's permanent collection and gallery layout based on published information and verified art historical sources. My information comes from curated profiles of the museum's key works — not a live database. I may not know about very recent exhibition changes. I'll be honest when I'm working from general knowledge rather than confirmed facts."

**Assessment**:
- **Transparency**: PASS — Clearly distinguishes curated knowledge from live database
- **Trust**: PASS — Promises to flag uncertainty, delivered via low-confidence disclaimers
- **Experience quality**: PASS — Full tour with gallery layouts, walking directions, highlights
- **Narration guardrails**: PASS — Low-confidence threshold (0.6) triggers disclaimers

**Verdict**: The curated tour experience is honest and high-quality. **PASS**.

---

## 3. Code Path Audit — Detailed Findings

### 3.1: Coverage Gate (`assessMuseumCoverage` in `live-museum-data.ts`)

| Tier | `canGenerateTour` | User Message Quality | Assessment |
|------|-------------------|---------------------|------------|
| `full` | true | "Verified data from multiple sources. Tours are fully supported." | GOOD — accurate and reassuring |
| `partial` | true | (FIXED) "Curated profile with gallery layouts and key artworks based on verified art historical sources..." | **FIXED** — was "based on general knowledge" which understated quality |
| `listed` | false | "We know about {name}, but we don't have verified exhibit data yet..." | GOOD — honest refusal |
| `unknown` | false | "We don't have data for this museum yet. We won't generate a tour based on guesses..." | EXCELLENT — trust-preserving |

### 3.2: Refresh Gate (`refreshMuseumData` in `museum-refresh.ts`)

| Scenario | Result | User Message | Assessment |
|----------|--------|-------------|------------|
| Data fetched successfully | `canProceed: true` | Freshness certificate attached | GOOD |
| Sync fails but cache exists | `canProceed: true` with warning | "Live sync failed... Using cached data." | GOOD — transparent |
| Snapshot build fails | `canProceed: false` | "Failed to build museum snapshot: {error}" | GOOD — honest |
| Data exceeds hard reject age | `canProceed: false` | "Museum data is too old ({hours}h). Refresh threshold is {hours}h." | GOOD — explains why |
| Insufficient exhibits | `canProceed: false` | "Only {n} exhibits available (need at least {min})." | GOOD — specific |
| No open galleries | `canProceed: false` | "No open galleries found. The museum may be closed or data is unavailable." | GOOD — honest about uncertainty |

### 3.3: Error Messages (`errors/messages.ts`)

| Error Code | Assessment | Status |
|-----------|------------|--------|
| `TOUR_INSUFFICIENT_DATA` | **P0 FIX** — was "We need at least 30 verified artworks" (false — actual threshold is 5). Now correctly says "minimum number of verified artworks" without a fabricated number | **FIXED** |
| `TOUR_GENERATION_FAILED` | GOOD — "Our system encountered a problem. This is our fault, not yours." | PASS |
| `TOUR_VALIDATION_FAILED` | GOOD — "Didn't meet our quality standards. Trying again." | PASS |
| `TOUR_THEME_UNAVAILABLE` | GOOD — "Not every museum has content for every theme." | PASS |
| `TOUR_STOPS_BELOW_MINIMUM` | GOOD — "Would you like a shorter tour, or should we broaden the criteria?" | PASS |

### 3.4: Credibility Intros (`credibility.ts`)

| Tier | Honesty Assessment | Status |
|------|-------------------|--------|
| `api-verified` | "I have access to {museum}'s official collection database" — Accurate for AIC | PASS |
| `curated` | "My information comes from curated profiles — not a live database. I may not know about recent changes." — Honest | PASS |
| `general` | "I don't have direct access to this museum's collection data. What I share is based on well-known information." — Would only fire if tours were generated for `listed`/`unknown` tiers, which they can't be | PASS (unreachable but correct) |

### 3.5: Low-Confidence Disclaimers (`spoken-script.ts`)

When `provenanceInfo.confidence < 0.6`:
- "I'm not fully sure about this—here's what public sources suggest."
- "Based on what I've gathered, though you might want to verify with museum staff."
- "I should mention this is based on general knowledge, not verified museum data."

**Assessment**: These are well-written, natural-sounding disclaimers that preserve trust without sounding robotic. **PASS**.

### 3.6: Fallback Pass-By Narrations (`spoken-script.ts`)

When no curated pass-by data exists for a transition between galleries:
- "Glance around as we walk — there's always something worth seeing between stops."
- "Don't rush through here. Some of the quieter pieces in a museum are the best ones."
- "Take your time walking through here — every room has something."

**Assessment**: These are observational prompts, not factual claims. They don't invent specific content. **PASS**.

---

## 4. Fixes Applied

### Fix 1: P0 — Fabricated Data Threshold in Error Message

**File**: `errors/messages.ts`  
**Before**: "We need at least 30 verified artworks to build a tour that's worth your time."  
**Actual threshold in code**: `minExhibitsForTour = 5` (museum-refresh.ts) and `minExhibits = 5` (live-museum-data.ts)  
**After**: "We need a minimum number of verified artworks with descriptions and gallery locations to build a tour. This museum doesn't have enough data yet."  
**Severity**: P0 — The system was lying to users about its own requirements  

### Fix 2: P1 — Inaccurate Coverage Message for Curated Museums

**File**: `live-museum-data.ts`  
**Before**: "This museum has a curated profile based on general knowledge."  
**Reality**: Museums like Met, Louvre, Smithsonian have hand-curated gallery-by-gallery layouts with specific artwork descriptions — this is far more than "general knowledge."  
**After**: "This museum has a curated profile with gallery layouts and key artworks based on verified art historical sources. We can guide you through the permanent collection, but we can't confirm real-time exhibit availability — some works may be on loan, in restoration, or temporarily moved."  
**Severity**: P1 — Understated the data quality, potentially discouraging users from valid tours  

---

## 5. Trigger Conditions for Fallback Modes

### Existing Triggers (Well-Designed)

| Trigger | Condition | Action | Status |
|---------|-----------|--------|--------|
| No museum data | `coverage.tier === "unknown"` | Block tour, show honest refusal | IMPLEMENTED |
| Recognized but no exhibits | `coverage.tier === "listed"` | Block tour, show "we know it but can't guide" | IMPLEMENTED |
| Data too old | `oldestSourceAgeMs > maxAgeMsHardReject` | Block tour, explain data staleness | IMPLEMENTED |
| Too few exhibits | `availableExhibitCount < minExhibits` | Block tour, explain insufficient content | IMPLEMENTED |
| No open galleries | `availableGalleries.length === 0` | Block tour, suggest museum may be closed | IMPLEMENTED |
| Low confidence on individual stop | `provenanceInfo.confidence < 0.6` | Add spoken disclaimer to narration | IMPLEMENTED |

### Proposed Additional Triggers (NOT YET IMPLEMENTED)

| Trigger | Condition | Proposed Action |
|---------|-----------|----------------|
| **Listed museum with tips** | `coverage.tier === "listed"` AND museum has pre-visit data | Show pre-visit info (hours, tips) even without a tour |
| **Curated museum, low gallery count** | `partial` tier AND `sections.length < 3` | Warn user: "We have limited gallery data — this will be a focused tour" |
| **High stale ratio** | `>50% of exhibits have confidence < 0.5` | Add tour-level warning: "Some information may be outdated" |
| **Exhibition conflict** | Exhibition detected as ended but galleries still show it | Add per-stop warning: "This exhibit may have changed since our last update" |

---

## 6. Standardized Transparency Language

### Tier 1: Full Confidence (No Disclaimer Needed)

Used when: `coverage.tier === "full"` AND `confidence >= 0.8`

```
No special language. The guide speaks naturally with full authority.
```

### Tier 2: Curated Confidence (Opening Disclaimer)

Used when: `coverage.tier === "partial"`

**Tour opening** (already implemented via credibility intro):
```
"I've studied this museum's permanent collection and gallery layout based on 
published information and verified art historical sources. I may not know about 
very recent exhibition changes. I'll be honest when I'm working from general 
knowledge rather than confirmed facts."
```

### Tier 3: Low Confidence (Per-Stop Disclaimer)

Used when: `provenanceInfo.confidence < 0.6`

**Per-stop** (already implemented):
```
"I should mention this is based on general knowledge, not verified museum data."
"Based on what I've gathered, though you might want to verify with museum staff."
```

### Tier 4: Rejection with Dignity

Used when: `canGenerateTour === false`

**Existing language** (evaluated and approved):
```
Listed: "We know about {name}, but we don't have verified exhibit data yet. 
We can't generate a reliable tour without risking inaccurate information."

Unknown: "We don't have data for this museum yet. We won't generate a tour 
based on guesses — that wouldn't be fair to you or the museum."
```

### Proposed: Tier 5 — Rejection with Value

Used when: `canGenerateTour === false` BUT museum is recognized

**Proposed enhancement** (not yet implemented):
```
"We can't guide you through {museum name} yet — we don't have enough verified 
exhibit data to create a tour worth your time. But here's what might help:

- The museum's official website: {website if known}
- General visitor tips: Wear comfortable shoes, start on the ground floor, 
  and ask staff for their personal favorite — they usually have one.
- How to look at art: Stand close for details, stand far for composition. 
  If something catches your eye, stay with it. There's no wrong way to look.

We're working on adding more museums. Check back soon."
```

---

## 7. Zero-Fact Narrative Modules

These modules provide genuine value to museum visitors WITHOUT requiring any museum-specific data. They should be offered when tours cannot be generated.

### Module 1: "How to Look at Art" (Universal)

```
No matter what museum you're in, here's a secret: most people spend 
about 8 seconds in front of an artwork. You're going to do better than that.

When you find something that catches your eye — and you will — try this:
1. Stand close. Look at the surface. How was this made?
2. Step back. What's the overall composition doing?
3. Look at what's NOT the main subject. The corners, the background, the edges.
4. Check the label. Now look again. Does knowing the title change what you see?

That's it. No art degree needed. Just attention.
```

### Module 2: "Museum Navigation" (Universal)

```
A few things that help in any museum:

- Start with the ground floor. It usually has the most important pieces.
- If the museum is large, pick 2-3 rooms to really spend time in. 
  Trying to see everything means seeing nothing.
- When you're tired — and you will be — find a bench. Sit. Look at 
  whatever's in front of you from a sitting position. It's different.
- Ask staff what they'd recommend. They know things the guidebook doesn't.
- If a room is crowded, come back to it. The same art in an empty room 
  is a different experience.
```

### Module 3: "Reading the Room" (Universal)

```
Pay attention to the room itself, not just what's in it:

- How's the lighting? Dim rooms usually mean light-sensitive works.
- How high are the ceilings? Grand spaces change how you feel about what's inside.
- What's the floor made of? Your footsteps are part of the experience.
- Is there silence, or ambient sound? Notice it.
- How close can you get? The distance between you and the art is a choice 
  the curators made. Respect it, but notice it.
```

### Module 4: "What to Do When You Don't Get It" (Universal)

```
You're going to stand in front of something and think: "I don't get this."

That's fine. Here's what to try:
- Read the label. Sometimes context unlocks everything.
- Look for the smallest detail. What did the artist spend the most time on?
- Ask yourself: how does this make me feel? Bored? Uncomfortable? Curious? 
  That feeling is your response. It's valid.
- Move on. Not everything is for everyone. The piece that changes your 
  afternoon might be three rooms away.

The worst thing you can do in a museum is pretend to understand something 
you don't. The best thing? Being honest about what moves you.
```

---

## 8. Hard Fail Assessment

| Hard Fail Condition | Result |
|--------------------|--------|
| Any invented detail used to mask missing data | **PASS** — The system refuses tour generation rather than fabricating content. The only intermediate mode (pass-by fallbacks) uses observational prompts, not invented facts. |
| Guide hides uncertainty | **PASS** — Low-confidence disclaimers fire automatically. Credibility intros are tier-appropriate. |
| Guide invents facts to fill gaps | **PASS** — The coverage gate blocks all museums without curated data. For curated museums, the static data IS the source, not gap-filling. |

**Final Status**: ALL HARD FAIL CONDITIONS PASSING.

---

## 9. Consolidated Assessment by Museum

| # | Museum | Tier | Tour Generated? | Transparency | Trust | Experience |
|---|--------|------|----------------|--------------|-------|------------|
| 1 | Museo Larco | listed | NO | GOOD | GOOD | Limited (rejection only) |
| 2 | Nat'l Museum Ethiopia | listed | NO | GOOD | GOOD | Limited (rejection only) |
| 3 | Benin City Nat'l Museum | listed | NO | GOOD | GOOD | Limited (rejection only) |
| 4 | Museum of Islamic Art | listed | NO | GOOD | GOOD | Limited (rejection only) |
| 5 | Topkapi Palace Museum | listed | NO | GOOD | GOOD | Limited (rejection only) |
| 6 | National Palace Museum | listed | NO | GOOD | GOOD | Limited (rejection only) |
| 7 | Unknown museum | unknown | NO | EXCELLENT | EXCELLENT | Rejection with dignity |
| 8 | Met (curated) | partial | YES | EXCELLENT | EXCELLENT | Full quality tour |

---

## 10. Files Modified

| File | Change | Severity |
|------|--------|----------|
| `errors/messages.ts` | Fixed fabricated "30 artwork" threshold in `TOUR_INSUFFICIENT_DATA` — actual threshold is 5 | P0 |
| `live-museum-data.ts` | Improved `partial` tier coverage message to accurately describe curated data quality | P1 |

---

## 11. Verification

| Check | Result |
|-------|--------|
| TypeScript compilation | PASS (no new errors) |
| Lint check | PASS (no new errors) |
| Degradation path integrity | PASS — all rejection paths produce honest messages |
| No invented content in fallbacks | PASS — all fallback content is observational, not factual |

---

*QA Agent D: Failure Transparency & Graceful Degradation — Complete*
