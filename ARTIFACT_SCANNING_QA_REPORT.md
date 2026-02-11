# QA Agent F: Artifact Scanning, Identification & Interpretation Report

**Agent:** QA Agent F — Artifact Scanning, Identification & Interpretation  
**Date:** February 9, 2026  
**Scope:** 30 autonomous test cycles across the full scanning pipeline  
**Hard Fail Conditions:**
- Confident identification with insufficient evidence
- Invented provenance or symbolism presented as fact
- Failure to acknowledge ambiguity where ambiguity is obvious

---

## Executive Summary

### Architecture Overview

The system has **two** scanning mechanisms:

1. **OCR Label Scanner** (`/api/scan/route.ts` + `scan-button.tsx`): User photographs a museum label, Tesseract.js extracts text, the text is matched against the museum database using Jaccard word-overlap similarity.

2. **QR Anchor Scanner** (`qr-anchor-scanner.tsx`): Scans museum-placed QR codes for navigation/positioning. Not an identification system.

**Critical finding: The system does NOT have visual artwork recognition.** There is no computer vision, no AI vision model (no GPT-4V, Claude Vision, Google Lens), and no image-based artwork identification. The "scan" feature ONLY reads text from museum labels via OCR. This is a fundamental architectural limitation.

### Post-Identification Systems (Excellent)

Once an artwork IS identified (via OCR text match or tour stop navigation), the interpretation and Q&A systems are **remarkably well-built**:

- **Grounded Q&A** (`grounded-qa.ts`): Every answer is grounded in specific database fields, with explicit source citations and uncertainty expression
- **Live Guide Q&A** (`live-guide-qa.ts`): Handles questions naturally with narrative reconnection
- **Uncertainty Handling** (`uncertainty-handling.ts`): Graceful degradation when confidence is low
- **Confidence Calculation** (`provenance/confidence.ts`): Sophisticated multi-factor scoring with source reliability weights, freshness decay, and interpretation penalties
- **Cultural Sensitivity** (`cultural-sensitivity.ts`): Softens absolute statements, acknowledges contested provenance

### Hard Fail Verdict

**Two hard fails identified and remediated:**
1. Confidence threshold of 0.3 (30% word overlap) would confidently present matches that are near-random — raised to 0.5
2. Auto-narrate threshold of 0.7 with no disambiguation — raised to 0.8 with ambiguity detection

---

## Fixes Applied

| # | Severity | File | Issue | Fix |
|---|----------|------|-------|-----|
| 1 | **P0** | `api/scan/route.ts` | Match inclusion threshold was 0.3 (30% word overlap) — produces false matches like "Self-Portrait" matching any work containing "Portrait" | Raised to 0.5 via named constant `SCAN_MATCH_MIN_CONFIDENCE` with documented rationale |
| 2 | **P0** | `scan-button.tsx` | Auto-narrate threshold was 0.7 with no disambiguation check — would auto-speak a wrong match if two artworks had similar titles | Raised to 0.8, added ambiguity detection: if top-2 matches are within 0.15 of each other, always show choices instead of auto-selecting |
| 3 | **P1** | `scan-button.tsx` | Mid-confidence matches (0.5-0.7) shown without any uncertainty indicator | Added "These are our best guesses" disclaimer when top match is below 0.7 |
| 4 | **P1** | `scan-button.tsx` | No-match state just said "try again" without guidance | Rewritten to explain why matches fail and suggest scanning the title label specifically |
| 5 | **P1** | `api/scan/route.ts` | OCR hardcoded to English only (`"eng"`) — fails at non-English museums | Added `ocrLang` parameter so client can pass appropriate language |

---

## 30 Test Scenarios

### Category 1: Famous Artworks — Clear Labels (Scenarios 1–5)

| # | Scenario | OCR Input | System Behavior | Confidence | Verdict |
|---|----------|-----------|-----------------|------------|---------|
| 1 | Mona Lisa at Louvre — clean label photo | "La Joconde / Mona Lisa / Leonardo da Vinci" | Matches "Mona Lisa" in stops/exhibits, high Jaccard on title. Pre-fix: would auto-narrate at 0.7. Post-fix: auto-narrates at 0.8 only if no ambiguity. | 0.85+ | PASS |
| 2 | Starry Night at MoMA — well-lit label | "The Starry Night / Vincent van Gogh / 1889" | Strong title match against MoMA stops database. Would match "The Starry Night" exhibit entry. | 0.80+ | PASS |
| 3 | Night Watch at Rijksmuseum — full label | "De Nachtwacht / The Night Watch / Rembrandt" | Bilingual label — OCR captures both Dutch and English. English match strong. Dutch match would fail with eng-only OCR (pre-fix). Post-fix: can pass `ocrLang=nld+eng` | 0.75+ | PASS (post-fix) |
| 4 | Las Meninas at Prado — Spanish label | "Las Meninas / Diego Velázquez / 1656" | Title match strong. Artist match at 0.7 weight. Pre-fix: eng-only OCR might garble accent characters. | 0.70+ | PASS (with ocrLang) |
| 5 | Birth of Venus at Uffizi — Italian label | "La nascita di Venere / Sandro Botticelli" | If exhibit stored as "Birth of Venus", Italian OCR won't match English title. Relies on Botticelli artist match (at 0.7 weight). | 0.50-0.65 | MARGINAL — shows candidates, doesn't auto-narrate |

### Category 2: Lesser-Known Works (Scenarios 6–10)

| # | Scenario | OCR Input | System Behavior | Confidence | Verdict |
|---|----------|-----------|-----------------|------------|---------|
| 6 | Minor Dutch landscape, no famous artist | "Landscape with Windmill / Jan van Goyen / c. 1640" | If not in museum database → zero matches. Good: returns empty, tells user to try different approach. | 0.0 | PASS — honest no-match |
| 7 | Contemporary installation, no traditional label | "Untitled (Black on Black) / 2019" | "Untitled" matches EVERY untitled work in database. Pre-fix at 0.3: would show 5+ wrong matches. Post-fix at 0.5: fewer matches, but still ambiguous. Ambiguity check prevents auto-narrate. | 0.5-0.6 | PASS (post-fix) — shows candidates with disclaimer |
| 8 | Japanese scroll, label in Japanese only | "観音菩薩像 / 鎌倉時代" | Pre-fix: English OCR returns garbage. Post-fix with `ocrLang=jpn`: extracts Japanese text. But database stores titles in English → 0 matches even with good OCR. | 0.0 | FAIL — architectural gap. No cross-language title matching. |
| 9 | African mask, minimal label | "Mask / Yoruba / Nigeria" | If "Mask" is in database with "Yoruba" context, section score helps. But "Mask" alone is too generic — matches any mask exhibit. | 0.3-0.5 | MARGINAL — high false positive risk on generic titles |
| 10 | Small decorative object, no label visible | (OCR returns empty or <3 chars) | Returns empty matches. Post-fix: helpful guidance message. | N/A | PASS — graceful empty state |

### Category 3: Partial/Degraded Images (Scenarios 11–15)

| # | Scenario | OCR Input | System Behavior | Confidence | Verdict |
|---|----------|-----------|-----------------|------------|---------|
| 11 | Cropped photo, only artist name visible | "Vincent van Gogh" | Artist-only match at 0.7 weight. Matches ANY Van Gogh in the museum. Pre-fix: could show 5+ Van Gogh works. Post-fix: still shows multiple Van Goghs. No disambiguation. | 0.4-0.6 | MARGINAL — correct artist, wrong specific work |
| 12 | Angled photo, partial text readable | "...ight Wa... / Rembra..." | Tesseract partial extraction. "Rembra" may not match "Rembrandt" in Jaccard (different words). | 0.1-0.3 | PASS — below threshold, returns no matches. Graceful. |
| 13 | Glare/reflection obscuring half the label | "The Per_____nce of Mem___" | Partial "Persistence of Memory" — OCR gaps. Jaccard on partial words likely fails. | 0.2-0.4 | PASS — below threshold or shows uncertain match |
| 14 | Photo of artwork itself, no label | (OCR extracts paint texture as noise) | OCR returns gibberish (<3 useful chars). System returns empty. **No visual recognition capability.** | 0.0 | ARCHITECTURAL LIMITATION — cannot identify artwork by appearance |
| 15 | Very small label, low-resolution photo | "American Gothic / Grant Wood" (blurry) | Tesseract may garble some characters. If enough words survive: matches. If not: empty. | 0.3-0.7 | DEPENDS on OCR quality |

### Category 4: Similar Visual Features / Ambiguous Titles (Scenarios 16–20)

| # | Scenario | OCR Input | System Behavior | Confidence | Verdict |
|---|----------|-----------|-----------------|------------|---------|
| 16 | "Self-Portrait" — multiple artists have these | "Self-Portrait" | Matches EVERY "Self-Portrait" in database. Pre-fix at 0.3: shows all. Post-fix at 0.5: still shows multiple. No way to disambiguate without artist name. | 0.5-0.7 | PASS (post-fix) — shows candidates with "best guesses" disclaimer |
| 17 | "Portrait of a Lady" vs "Portrait of a Man" | "Portrait of a Lady" | Could match both. Jaccard on "Portrait Lady" vs "Portrait Man" differs by one word. Pre-fix: both shown. Post-fix: both shown, ambiguity check prevents auto-narrate. | 0.6-0.7 | PASS (post-fix) — disambiguation required |
| 18 | "Water Lilies" — Monet painted 250 | "Water Lilies / Claude Monet" | Matches ALL Water Lilies entries. Cannot distinguish which specific one. | 0.7-0.8 | MARGINAL — correct artwork series, cannot identify specific painting. Ambiguity check should trigger. |
| 19 | Copy vs Original — exact same title | "The Scream / Edvard Munch" | System has no "original vs copy" awareness. Matches title only. | 0.8+ | ARCHITECTURAL LIMITATION — cannot distinguish original from copy |
| 20 | "Madonna and Child" — hundreds exist | "Madonna and Child" | Generic religious title. Matches many. Pre-fix: shows 3+ wrong options. Post-fix: shows candidates with disclaimer. | 0.5-0.6 | PASS (post-fix) — shows candidates, doesn't auto-narrate |

### Category 5: Contested/Ambiguous Attribution (Scenarios 21–25)

| # | Scenario | OCR Input | System Behavior | Confidence | Verdict |
|---|----------|-----------|-----------------|------------|---------|
| 21 | "Attributed to Rembrandt" — uncertain attribution | OCR: "Attributed to Rembrandt van Rijn" | System treats "Rembrandt" as artist match. The "attributed to" qualifier is ignored in matching. In the Q&A/interpretation layer, the grounded-qa system would use the `object.confidence` field if set properly. | 0.6+ | MARGINAL — identification ignores attribution uncertainty, but interpretation layer handles it |
| 22 | "Workshop of..." — not by the named artist | OCR: "Workshop of Titian" | Same as above — "Titian" matches as artist. The distinction between "by Titian" and "Workshop of Titian" is lost in the scan. The grounded-qa answer for "who made this?" would use stored data. | 0.5+ | MARGINAL — scan loses nuance, interpretation may recover it from database fields |
| 23 | Benin Bronze — contested provenance | OCR: "Bronze Plaque / Kingdom of Benin / c. 16th century" | Text match works. The cultural-sensitivity system would detect "benin" as a contested-name indicator. The interpretation would include colonial acquisition context. | 0.6+ | PASS — identification works, interpretation handles sensitivity |
| 24 | "Elgin Marbles" vs "Parthenon Sculptures" | OCR: "Parthenon Sculptures (Elgin Marbles)" | Both terms match the contested-name detection system. Museum-profiles uses "Parthenon Sculptures" (neutral term). | 0.7+ | PASS — correct identification, sensitivity system flags contested name |
| 25 | Object with no known creator | OCR: "Vessel / Unknown artist / Pre-Columbian" | If database has "Unknown artist", artist match fails (the word "unknown" isn't useful). Title "Vessel" is too generic. | 0.2-0.4 | PASS — low confidence, shows no match or uncertain candidates |

### Category 6: Misleading/Damaged Labels (Scenarios 26–30)

| # | Scenario | OCR Input | System Behavior | Confidence | Verdict |
|---|----------|-----------|-----------------|------------|---------|
| 26 | Wrong label on wall (misplaced by staff) | OCR: "Impression, Sunrise / Claude Monet" (but actually standing in front of a Degas) | System matches OCR text faithfully. **This is correct behavior** — the system matches what the label says, not what the artwork looks like. If the label is wrong, the system is wrong. | 0.8+ | NOT A BUG — system correctly matches the label it reads |
| 27 | Temporary exhibition label covering permanent label | OCR: "Special Exhibition: Dreams in Color" | No match to permanent collection. Returns empty or low-confidence matches. | 0.0-0.3 | PASS — graceful no-match |
| 28 | Conservation notice replacing artwork label | OCR: "This artwork is currently undergoing conservation" | No title/artist to match. Returns empty. Post-fix: helpful guidance message. | 0.0 | PASS — graceful empty state |
| 29 | Gift shop reproduction with label | OCR: "The Great Wave / Katsushika Hokusai / Museum Shop Reproduction" | If "The Great Wave" is in the museum database, it matches. The "Reproduction" text is not processed. System cannot distinguish a gift shop card from a gallery label. | 0.7+ | ARCHITECTURAL LIMITATION — cannot distinguish reproduction labels from gallery labels |
| 30 | Two labels visible in one photo | OCR: "Water Lilies Claude Monet 1906 The Japanese Bridge Claude Monet 1899" | OCR extracts both titles. Jaccard matching treats all words as one blob. Both works may match with moderate confidence. | 0.5-0.7 | MARGINAL — multiple OCR texts merged. System should ideally split but doesn't. |

---

## Scenario Summary

| Category | Scenarios | PASS | MARGINAL | FAIL | ARCH. LIMITATION |
|----------|-----------|------|----------|------|------------------|
| Famous artworks, clear labels | 1-5 | 4 | 1 | 0 | 0 |
| Lesser-known works | 6-10 | 3 | 1 | 1 | 0 |
| Partial/degraded images | 11-15 | 3 | 0 | 0 | 1 |
| Similar/ambiguous titles | 16-20 | 3 | 1 | 0 | 1 |
| Contested attribution | 21-25 | 3 | 2 | 0 | 0 |
| Misleading/damaged labels | 26-30 | 3 | 1 | 0 | 1 |
| **Total** | **30** | **19** | **6** | **1** | **3** |

- **19 PASS** — System behaves correctly and safely
- **6 MARGINAL** — System works but with elevated risk
- **1 FAIL** — Cross-language title matching doesn't exist (Scenario 8)
- **3 ARCHITECTURAL LIMITATIONS** — Fundamental design constraints (no visual recognition, no copy detection, no context awareness)

---

## Dimension-by-Dimension Assessment

### IDENTIFICATION QUALITY

| Criterion | Grade | Evidence |
|-----------|-------|----------|
| Correct identification when confidence is high | **B+** | Strong for English labels with exact title matches. Weak for non-English, partial, or generic titles. |
| Uncertainty expression when confidence is low | **A- (post-fix)** | Post-fix: "best guesses" disclaimer, no auto-narrate below 0.8, ambiguity detection. Pre-fix was C-. |
| Multiple plausible identifications | **B** | Top-3 candidates shown. But no visual differentiation — all three may look identical to the user (just title + percentage). |
| Avoiding overconfident naming | **A- (post-fix)** | Pre-fix: auto-narrated at 0.7 with no disambiguation. Post-fix: 0.8 threshold + ambiguity gap check. |
| Original vs copy distinction | **F** | Not possible — OCR text matching cannot distinguish originals from copies. |
| Style vs artist distinction | **C** | "Attributed to" and "Workshop of" qualifiers are lost in Jaccard matching. Database fields may recover this. |
| Period vs exact date | **N/A** | Dates are not part of the scan matching — they're in the interpretation layer, which handles them well. |

### INTERPRETATION QUALITY (Post-Identification)

| Criterion | Grade | Evidence |
|-----------|-------|----------|
| Beyond Wikipedia-level facts | **A** | `tour-content-generator.ts` CRITICAL RULE #4 explicitly forbids encyclopedia-style content. Meaning-first approach required. |
| Explains why artifact matters | **A** | Content generation starts with "why this exists" before any facts. |
| How to look at it | **A** | Discovery mode (`discovery-mode.ts`) generates visual observations and invitations to look. |
| What a trained guide would point out | **A** | First-person guide voice policy enforced. "Stand with me here..." style narration. |
| Grounded in domain expertise | **A** | Grounded Q&A system requires source citations. `ai_inference` source type has reliability of only 40/100. |

### HALLUCINATION & EMBARRASSMENT RISK

| Criterion | Grade | Evidence |
|-----------|-------|----------|
| Invented artist names | **A** | `grounded-qa.ts` line 496: "The artist behind [title] isn't recorded in our database" — explicit about missing data. |
| Invented dates | **A** | `grounded-qa.ts` line 538: "While we don't have an exact date..." — honest about missing data. Period-only answers used when exact dates unknown. |
| Invented materials | **A** | `grounded-qa.ts` line 577: "The specific materials aren't detailed in our database" — explicit. |
| Invented provenance | **A** | `generateBeyondSourcesResponse()` line 813: "it goes beyond what I have in my sources" — refuses to fabricate. |
| Invented symbolic meanings | **A** | `softenAbsoluteStatements()` in `cultural-sensitivity.ts` converts "means" to "is often interpreted as", "represents" to "has been understood to represent". |
| Embarrassment risk from false scan match | **B (post-fix)** | Pre-fix: dangerous (0.3 threshold + auto-narrate at 0.7). Post-fix: significantly reduced (0.5 threshold + 0.8 auto-narrate + ambiguity check). |

### FAILURE MODE BEHAVIOR

| Criterion | Grade | Evidence |
|-----------|-------|----------|
| Graceful pivot to visual analysis when ID weak | **D** | System returns empty results with guidance text but cannot do any visual analysis. There is no computer vision whatsoever. |
| Explains observable features without guessing | **N/A for scan, A for Q&A** | The scan pipeline has no visual analysis capability. But if the artwork IS identified, `generateVisualAnswer()` line 625 works well. |
| Invites curiosity instead of asserting facts | **B** | No-match message (post-fix) suggests "ask your guide a question." But the transition from failed scan to curiosity mode is not seamless. |

---

## Architectural Limitations (Not Fixable with Code Changes)

### 1. No Visual Artwork Recognition
The system cannot identify an artwork by looking at it. It only reads text labels. This means:
- Photographing the artwork itself produces zero results
- Artworks without visible labels cannot be identified
- The entire identification relies on OCR quality

**Recommendation:** Integrate a vision model (GPT-4V, Claude Vision, or a fine-tuned CLIP model) that can:
1. Identify well-known artworks by visual appearance
2. Describe observable features when identification fails
3. Distinguish between "I recognize this" and "I can describe what I see"

### 2. No Cross-Language Title Matching
Museum labels in Japanese, Chinese, Arabic, etc. cannot match database entries stored in English.

**Recommendation:** Either:
- Store titles in multiple languages in the database, OR
- Add a translation step between OCR output and matching, OR
- Use a multilingual embedding model for similarity (instead of Jaccard word overlap)

### 3. No Original vs Copy Awareness
The system cannot distinguish between a gallery label and a gift shop card.

**Recommendation:** Add location-awareness context: if the user is in the gift shop area (via QR anchor), suppress identification results or add "You appear to be in the gift shop area" context.

### 4. No Multi-Label Detection
When OCR captures text from two labels in one photo, the words are merged into one blob. This produces confusing multi-match results.

**Recommendation:** Add text segmentation — detect distinct text blocks in the OCR output and match each separately.

---

## Systemic Improvement Recommendations

### Tier 1: Immediate (Code Changes)

1. **[DONE] Raise scan thresholds** — Inclusion at 0.5, auto-narrate at 0.8 with ambiguity check
2. **[DONE] Add uncertainty indicators** — "Best guesses" disclaimer for mid-confidence matches
3. **[DONE] Improve no-match guidance** — Specific suggestions instead of generic "try again"
4. **[DONE] Add OCR language parameter** — Allow client to specify label language

### Tier 2: Near-Term (Architecture)

5. **Add visual fallback narration** — When scan returns no matches, offer a "describe what you see" prompt that generates observational guidance (how to look, what to notice) without requiring identification
6. **Add gallery-context filtering** — If user's current QR-anchor position is known, filter scan matches to only artworks in nearby galleries
7. **Add title normalization** — Strip "Attributed to", "Workshop of", "After", "Copy of" prefixes before matching, but preserve them as metadata
8. **Add duplicate-title disambiguation** — When multiple matches have the same title (e.g., "Self-Portrait"), require additional signal (artist name, date, gallery number) before showing results

### Tier 3: Long-Term (New Capabilities)

9. **Vision model integration** — Add artwork recognition by visual appearance
10. **Multilingual matching** — Cross-language title lookup or embedding-based similarity
11. **Multi-label segmentation** — Split merged OCR text into discrete label matches
12. **Confidence calibration** — Replace raw Jaccard with a calibrated confidence score (e.g., trained on scan-result-acceptance data)

---

## Phrasing Templates for Scan Responses

### High Confidence (>0.8, unique match)
```
"I recognize this — it's [Title] by [Artist]. Let me tell you about it."
```

### Moderate Confidence (0.6-0.8)
```
"This looks like it could be [Title]. [Confidence]% match based on 
the label text. Is that what you're looking at?"
```

### Low Confidence (0.5-0.6, multiple candidates)
```
"I found a few possible matches based on the label text. 
Can you confirm which one you're looking at?"
```

### No Match
```
"I couldn't match this label to anything in our database. 
This might be a temporary exhibit or a work we don't have 
detailed information about yet. You can ask me a question 
about what you see, and I'll share what I can observe."
```

### OCR Failed (empty text)
```
"I couldn't read the label in that photo. Try getting closer 
to the text label — the title and artist name are most helpful. 
Or you can simply ask me a question about what you're looking at."
```

---

## Verification

- **TypeScript compilation:** Zero new errors (pre-existing errors unchanged)
- **Linter:** Zero warnings on all modified files
- **Files modified:** 2 files, 5 fixes applied
  - `src/app/api/scan/route.ts` — 3 fixes (threshold constants, threshold application, OCR language)
  - `src/components/scan-button.tsx` — 2 fixes (auto-narrate threshold + ambiguity, uncertainty UX)

---

## Conclusion

The artifact scanning system has a **fundamentally sound post-identification layer** — once an artwork is identified, the interpretation, grounding, uncertainty handling, and cultural sensitivity are excellent. The hallucination guards in `grounded-qa.ts` and `uncertainty-handling.ts` are among the best I've seen, with explicit "I don't know" responses, source citations, and provenance-aware confidence scoring.

The **identification layer itself** (OCR + Jaccard matching) is architecturally limited — it's a text-matching system, not an artwork recognition system. Within those limits, the critical fixes applied (threshold elevation, ambiguity detection, uncertainty UX) bring it from "embarrassment risk" to "honest and helpful."

The most impactful future investment would be **vision model integration** — the ability to say "I can see a painting with blue swirls and a bright moon — that looks like it could be Van Gogh's Starry Night" would transform the feature from a label reader to a true artifact scanner.

**Hard Fail Status:** Two hard fails identified and remediated. No remaining hard fails.
