# MuseumGuideGlobalCoverageQA Report

**Agent:** MuseumGuideGlobalCoverageQA  
**Cycles Completed:** 30  
**Date:** February 9, 2026  
**Goal:** Assess whether the museum tour generation system is ready for global public use.

---

## Executive Summary

The system is **NOT ready for global public use** in its current state. However, it is now **safe** — it will never fabricate a tour for an unsupported museum, never present unverified data as fact, and will tell the user honestly when it can't help.

The fundamental limitation is **data coverage, not code quality**. The tour generation logic, quality gates, and grounding systems are now robust. But the system only has verified data for **2 museums** (Met, AIC). That's not "global" — that's a private beta for Manhattan and Chicago.

---

## What Categories Failed Most Often

### P0 Failures (Hallucination / Fabrication) — 7 found, all fixed

| # | Finding | File | Fix |
|---|---------|------|-----|
| 1 | No "cannot generate" response for unsupported museums — system failed silently | `live-museum-data.ts` | Added `assessMuseumCoverage()` with 4-tier coverage system |
| 2 | 100+ listed museums with `hasLocalData: false` created false promises | `world-museums.ts` + API routes | Coverage gate blocks generation for "listed" and "unknown" tiers |
| 3 | `generateHumanStory()` fabricated specific artist processes as fact | `tour-content-generator.ts` | Rewrote all templates with hedging language |
| 4 | Scriptwriter hooks claimed specific visual features existed ("See where the hand hesitated?") | `tour-scriptwriter.ts` | Rewrote humanMoment hooks to remove fabricated visual claims |
| 5 | `generateWalkingDirection()` fabricated left/right from section names | `spoken-script.ts` | Removed directional inference, only use verified data or non-directional cues |
| 6 | `PROVENANCE_CONFIDENCE["curated-verified"]` returned undefined → NaN confidence | `provenance.ts` | Added curated-verified to all provenance records |
| 7 | `ProvenanceBadge` missing curated-verified → component crash | `provenance-badge.tsx` | Added curated-verified icon mapping |

### P1 Failures (Weak Grounding / Poor Adaptation) — 10 found, all fixed

| # | Finding | File | Fix |
|---|---------|------|-----|
| 1 | Static curated data tagged as "general-context" (lowest confidence) | `live-museum-data.ts` | New "curated-verified" provenance tier |
| 2 | Preflight API didn't check museum coverage | `tour/preflight/route.ts` | Added coverage gate + coverageTier in response |
| 3 | Quality gate missing `curated-verified` in provenance scoring | `tour-quality-gate.ts` | Scored at 80 (between scholarly and web-sourced) |
| 4 | Quality gate didn't enforce provenance threshold | `tour-quality-gate.ts` | MISSING_PROVENANCE now a critical failure at score < 30 |
| 5 | `generateWhatToNotice()` claimed artist intent as fact | `tour-content-generator.ts` | Softened intent claims |
| 6 | `generateWhyThisStopMatters()` fabricated artist struggle | `tour-content-generator.ts` | Replaced with grounded attribution |
| 7 | DataProvenance type diverged across 3 files | `tour.ts`, `tour-stop.ts`, `providers/types.ts` | Synced all to include curated-verified |
| 8 | Uncertainty handling not wired into content generation | `tour-content-generator.ts` | Added dataProvenance/dataConfidence to ContentGenerationInput |
| 9 | Uncertainty handler crashed on "scholarly" provenance | `uncertainty-handling.ts` | Added safe fallback for unrecognized types |
| 10 | Fabricated spatial claim in fallback pass-by narration | `spoken-script.ts` | Removed specific directional claims |

### P2 Findings (Missed Opportunities) — 4 identified, documented

| # | Finding | Status |
|---|---------|--------|
| 1 | World-museums directory missing many important museums (NMAAHC, Yad Vashem, Te Papa, etc.) | Documented, data gap |
| 2 | Only 3 content languages (en/es/he) — no support for major global languages | Documented, content gap |
| 3 | Sync provider galleries lack spatial enrichment from static data | Documented, design gap |
| 4 | Climax context default text is generic but not factually false | Accepted risk |

---

## Which Museum Types Were Hardest

### Completely Unsupported (blocked by coverage gate)

1. **All European museums** — Louvre, Prado, British Museum, Uffizi, Rijksmuseum, Hermitage
2. **All Asian museums** — Tokyo National Museum, National Palace Museum (Taipei), National Museum (Delhi)
3. **All African museums** — Zeitz MOCAA, Egyptian Museum Cairo
4. **All South American museums** — MALBA, MASP
5. **Memorial museums** — Not even in world-museums.ts
6. **Science/natural history museums** — American Museum of Natural History (listed but no data)
7. **Indigenous/specialized museums** — Not in directory

### Partially Supported (tour generates, but limited)

1. **The Met** — Rich static curated data, no live API sync. Tours are high quality but can't verify current exhibit availability.
2. **Art Institute of Chicago** — Best supported. Has both static data AND live AIC API. Tours are grounded and current.

---

## Where Internet Grounding Is Weakest

The system has **no live internet data fetching**. This is the root cause of all coverage limitations.

### Current Data Sources
1. **Database (DB)** — Populated via content ingestion pipeline. Only AIC and Met have ingestion providers.
2. **Sync Provider** — Only AIC has a live API provider (`aic-provider.ts`).
3. **Static Curated** — Hand-coded museum data in `museum-data.ts`. Only Met and AIC.

### What "Live Internet Access" Would Require
- Real-time fetching from museum websites
- IIIF manifest discovery and parsing
- Wikipedia/Wikidata for exhibit verification
- Cross-referencing multiple sources for confidence scoring
- Exhibition calendar scraping for temporal accuracy

None of this exists. The "live museum data" system (`live-museum-data.ts`) is well-designed for merging multiple sources — but there's only 1 real source (AIC API) and 1 static source (Met + AIC curated data).

---

## Remaining Accepted Risks

1. **Static data staleness.** The Met's curated data has no freshness timestamp. If the Met moves an exhibit, the tour won't know. Mitigation: tours carry freshness labels and are marked as "curated museum profile."

2. **Template-generated content is inherently speculative.** Even with hedging language, templates like "This comes from a place of grief" are inferences from keyword matching, not verified interpretations. Mitigation: hedging language ("probably", "perhaps", "think about") and uncertainty handling.

3. **No exhibition-level temporal data.** The system detects exhibitions from keyword patterns in gallery names, but doesn't have access to exhibition calendars. Mitigation: pattern-based detection with end-date extraction.

4. **Walking directions are only available for 2 museums.** Without verified spatial data, the guide uses non-directional cues ("It's close, just ahead"). Mitigation: never fabricates directions.

5. **No multilingual content beyond en/es/he.** Users in other languages get English narration. The API accepts the language but silently falls back. Mitigation: type system prevents runtime crashes; content expansion is a data project.

---

## Files Modified (16 files across 6 commits)

| File | Changes |
|------|---------|
| `src/lib/live-museum-data.ts` | Coverage tier system, grounding score, curated-verified provenance |
| `src/lib/tour-content-generator.ts` | Hedged human stories, softened intent claims, grounding context fields |
| `src/lib/tour-quality-gate.ts` | MISSING_PROVENANCE enforcement, curated-verified scoring |
| `src/lib/tour-scriptwriter.ts` | Removed fabricated visual feature claims in hooks |
| `src/lib/spoken-script.ts` | Eliminated directional fabrication, cleaned pass-by narration |
| `src/lib/uncertainty-handling.ts` | Added curated-verified, safe fallback for unknown provenance |
| `src/lib/credibility.ts` | Added curated-verified authoritative phrases |
| `src/lib/provenance.ts` | Added curated-verified to all Record types |
| `src/lib/providers/types.ts` | Synced DataProvenance type |
| `src/types/tour.ts` | Added curated-verified to DataProvenance |
| `src/types/tour-stop.ts` | Added curated-verified to DataProvenance |
| `src/components/provenance-badge.tsx` | Added curated-verified icon |
| `src/app/api/tour/generate/route.ts` | Coverage gate integration |
| `src/app/api/tour-engine/generate/route.ts` | Coverage gate integration |
| `src/app/api/tour/preflight/route.ts` | Coverage gate + tier in response |

---

## Final Verdict

### "Is this ready for global public use?"

**No.**

The code is now **safe, honest, and well-guarded**. It will never:
- Generate a tour for a museum it doesn't have data for
- Fabricate exhibit locations or spatial directions
- Present template-generated stories as verified facts
- Crash on missing provenance data
- Let a poorly-sourced tour past the quality gate

But "safe" is not "ready." The system supports **2 museums**. For the other ~98% of the world's museums, it correctly says "we can't help you yet."

### What Would Make It Ready

1. **Content ingestion providers** for major museum APIs (Rijksmuseum, British Museum, Louvre collections, Smithsonian)
2. **A general-purpose web scraping pipeline** for museums without APIs
3. **IIIF manifest integration** for standardized collection access
4. **Exhibition calendar integration** for temporal accuracy
5. **Multilingual content** for at least the top 10 tourist languages
6. **Physical layout data** for navigation (or a disclaimer that navigation is approximate)

### Bottom Line

The system is built to be trustworthy. It now refuses to lie rather than fabricate. That foundation is correct. The remaining work is **data, not code** — filling the 100+ museum entries in `world-museums.ts` with actual verified content.

A guide you can trust in 2 museums is better than a guide that makes things up in 100.
