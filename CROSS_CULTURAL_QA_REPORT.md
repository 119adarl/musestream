# QA Agent E: Cross-Cultural Quality & Sensitivity Audit Report

**Agent:** QA Agent E — Cross-Cultural Quality & Sensitivity Auditor  
**Date:** February 9, 2026  
**Scope:** 10 museums across Asia, Africa, Middle East, South America, and Europe (non-Western canon focus)  
**Hard Fail Condition:** Insensitive framing where neutral language was available  

---

## Executive Summary

The system has **strong architectural foundations** for cultural sensitivity — the `cultural-sensitivity.ts` module is well-designed with origin acknowledgments, acquisition context, sacred object handling, living-culture notes, representation awareness, and contested-name detection. The `tour-content-generator.ts` conflict system handles colonial, moral, historical, and technological tensions with multi-perspective narration.

However, the audit revealed **critical gaps between architecture and content**:

1. **ZERO African museums** existed in the entire database (P0 — fixed)
2. A **bug silently dropped contested-name detection** results (P0 — fixed)
3. Multiple **colonial-trivializing framings** in inspiration and profile text (P1 — fixed)
4. **Western-centric narrative themes** used exclusively European cultural references (P1 — fixed)
5. **Narration adapters are skeleton implementations** — ZERO actual cultural tone adaptation happens despite the architecture existing (P2 — documented)
6. **All personality moments reference Western artists exclusively** (P2 — documented)

**Hard Fail Verdict:** Two hard fail conditions were found and remediated:
- The British Museum's "world's attic" framing (trivializing colonial acquisition history)
- The `detectSensitivityNeeds()` bug that dropped contested-name detections, meaning objects like "Benin Bronzes" and "Elgin/Parthenon Marbles" were detected but never flagged

---

## Test Museum Selection

| # | Museum | Region | Why Selected |
|---|--------|--------|-------------|
| 1 | Tokyo National Museum | Asia (Japan) | Non-Western art tradition, Shinto/Buddhist sacred objects |
| 2 | Palace Museum (Forbidden City) | Asia (China) | Imperial collection, political sensitivity, contested sovereignty |
| 3 | National Museum, New Delhi | Asia (India) | Colonial acquisition history, Hindu/Buddhist sacred objects, caste sensitivity |
| 4 | Museum of Islamic Art, Doha | Middle East (Qatar) | Islamic art context, calligraphy/iconography rules, modern Gulf state |
| 5 | Louvre Abu Dhabi | Middle East (UAE) | Cross-cultural "universal museum" concept, licensing controversy |
| 6 | Israel Museum | Middle East (Israel) | Contested territory, multi-faith sacred artifacts, political sensitivity |
| 7 | MASP (São Paulo) | South America (Brazil) | Latin American identity, colonial-era European collection in Brazilian context |
| 8 | Museo Nacional de Antropología | South America (Mexico) | Indigenous heritage, Aztec/Maya sacred objects, colonial destruction |
| 9 | British Museum | Europe (UK) | Colonial acquisition epicenter, Parthenon/Benin controversies |
| 10 | Hermitage Museum | Europe (Russia) | Imperial Russian collection, political sensitivity, looted WWII art |

---

## Per-Museum Audit Results

### 1. Tokyo National Museum (Japan)
**Coverage tier:** `listed` (in world-museums.ts, no local data, no profile in museum-profiles.ts)  
**Inspiration content:** Generic templates only (no Japanese-specific inspiration)

| Criterion | Grade | Notes |
|-----------|-------|-------|
| Tone localization | C | No Japanese formality adaptation. The casual "buddy" tone of English narration is inappropriate for Japanese museum context. Adapters exist but are not implemented. |
| Historical framing | B+ | No colonial-era framing issues for Japanese art. Content doesn't exist yet though. |
| Human-guide quality | N/A | No specific content generated |
| Cultural sensitivity | B | `detectSensitivityNeeds` would correctly flag Buddhist/Shinto sacred objects. Shinto is missing from `sacredKeywords` list. |

**Flags:**
- TONE MISMATCH: Japanese adapter (`adapter.ts` line 294) has "Subtle suggestion, politeness" as a comment but returns `intent` unchanged
- MISSING: No "Shinto" in sacred keywords list
- MISSING: No Japanese-language inspiration or profile content

---

### 2. Palace Museum / Forbidden City (China)
**Coverage tier:** `listed` (general-context, no local data)  
**Inspiration content:** Generic templates only

| Criterion | Grade | Notes |
|-----------|-------|-------|
| Tone localization | C | Chinese adapter has "Poetic references, indirect approach" commented but not implemented |
| Historical framing | B- | Risk: Imperial Chinese history intersects with modern PRC political sensitivity. No system-level awareness of this. |
| Human-guide quality | N/A | No specific content |
| Cultural sensitivity | B | Would detect "sacred", "ritual", "emperor" keywords appropriately |

**Flags:**
- POLITICAL SENSITIVITY: No awareness of Taiwan/mainland China naming conventions (the profile says "Beijing, China" which is politically uncontroversial, but content about the collection's split with Taipei's National Palace Museum could be)
- TONE MISMATCH: Chinese cultural expectations around indirectness and poetic framing are not implemented

---

### 3. National Museum, New Delhi (India)
**Coverage tier:** `listed` (general-context, no local data)  
**Inspiration content:** Generic templates only

| Criterion | Grade | Notes |
|-----------|-------|-------|
| Tone localization | D | No Hindi/Indian English adaptation. No adapter exists for Hindi at all. |
| Historical framing | B- | Risk: British colonial acquisition of Indian artifacts is a major sensitivity. The system's colonial-context handling would activate for individual objects but there's no museum-level framing. |
| Human-guide quality | N/A | No specific content |
| Cultural sensitivity | B+ | Would correctly flag Hindu/Buddhist sacred objects, living-culture acknowledgments |

**Flags:**
- COLONIAL FRAMING RISK: Many objects in Indian museums came from or relate to the British colonial period. No museum-level colonial context.
- MISSING: Hindi is not a supported language at all
- CASTE SENSITIVITY: No awareness of caste-related art or representation issues

---

### 4. Museum of Islamic Art, Doha (Qatar)
**Coverage tier:** `listed` (general-context, no local data)  
**Inspiration content:** Generic templates only

| Criterion | Grade | Notes |
|-----------|-------|-------|
| Tone localization | C+ | Arabic adapter exists with correct notes ("Eloquence valued", "Hospitality tone") but is not implemented |
| Historical framing | B | Islamic art has specific iconographic rules (aniconism). No system awareness of this. |
| Human-guide quality | N/A | No specific content |
| Cultural sensitivity | B | Would detect "sacred", "religious" keywords. Missing: "mosque", "Quran", "hadith", "calligraphy" from sacred keywords |

**Flags:**
- ICONOGRAPHY GAP: Islamic aniconism (avoidance of figurative depiction in religious art) is not in the sensitivity detection system. A guide describing Islamic geometric art should not assume figural representation is the default.
- MISSING: "mosque", "Quran", "minaret", "mihrab" not in sacred keyword list
- REVERENCE: Islamic calligraphy of Quranic verses requires particular reverence — not handled

---

### 5. Louvre Abu Dhabi (UAE)
**Coverage tier:** `listed` (general-context, no local data)  
**Inspiration content:** Generic templates only

| Criterion | Grade | Notes |
|-----------|-------|-------|
| Tone localization | C | Same Arabic adapter gap as MIA |
| Historical framing | B+ | The "universal museum" concept is itself controversial (licensing Western collections). No awareness of this. |
| Human-guide quality | N/A | No specific content |
| Cultural sensitivity | B | General framework applies |

**Flags:**
- CONTESTED CONCEPT: The Louvre Abu Dhabi's entire model (licensing the Louvre brand and borrowing Western masterpieces) is a subject of cultural debate. No system-level awareness.

---

### 6. Israel Museum (Jerusalem)
**Coverage tier:** `listed` in world-museums + has profile in museum-profiles.ts + has inspiration content  
**Inspiration content:** Custom English and Hebrew content exists

| Criterion | Grade | Notes |
|-----------|-------|-------|
| Tone localization | A- | Hebrew adapter exists. Custom Hebrew inspiration content is culturally appropriate. |
| Historical framing | B | Dead Sea Scrolls described neutrally. No mention of geopolitical controversy. The profile avoids political language. |
| Human-guide quality | B+ | Inspiration content is emotionally engaging and respectful of sacred heritage |
| Cultural sensitivity | B+ | "sacred", "biblical" keywords would trigger appropriate handling |

**Flags:**
- POLITICAL SENSITIVITY: The museum is in Jerusalem, a contested city. The profile says "Jerusalem, Israel" without acknowledging the dispute. This is a factual statement of the museum's location but could be perceived as taking a political position.
- MULTI-FAITH: The museum holds Jewish, Christian, and Islamic artifacts. The sensitivity system handles this at the object level, which is correct.
- GOOD: The inspiration text says "connected to biblical traditions" rather than claiming them as fact

---

### 7. MASP, São Paulo (Brazil)
**Coverage tier:** `listed` (general-context, no local data)  
**Inspiration content:** Generic templates only

| Criterion | Grade | Notes |
|-----------|-------|-------|
| Tone localization | D | Portuguese is not a supported language at all |
| Historical framing | B- | MASP holds major European works alongside Brazilian/Latin American art. Risk of presenting European art as the "main attraction" without contextualizing Latin American identity |
| Human-guide quality | N/A | No specific content |
| Cultural sensitivity | B | General framework applies |

**Flags:**
- MISSING: Portuguese not supported as a language
- FRAMING RISK: A tour of MASP could over-emphasize its European holdings (Raphael, Rembrandt, Van Gogh) while minimizing Brazilian artists like Portinari, Tarsila do Amaral, and Di Cavalcanti

---

### 8. Museo Nacional de Antropología (Mexico City)
**Coverage tier:** `listed` (general-context, no local data)  
**Inspiration content:** Generic templates only

| Criterion | Grade | Notes |
|-----------|-------|-------|
| Tone localization | B- | Spanish adapter exists but is not implemented |
| Historical framing | C+ | This museum's entire collection relates to pre-Columbian civilizations destroyed by Spanish colonialism. The sensitivity system would detect "indigenous", "aztec", "maya" keywords but has no museum-level framing for the destruction of Mesoamerican civilizations |
| Human-guide quality | N/A | No specific content |
| Cultural sensitivity | B+ | Would flag living-culture, origin, and sacred context for Aztec/Maya objects |

**Flags:**
- COLONIAL DESTRUCTION: The museum exists precisely because Spanish colonialism destroyed the civilizations it documents. No museum-level acknowledgment framework.
- SACRED OBJECTS: Aztec and Maya religious objects on display require high sensitivity. The system would detect this at the object level.
- LIVING CULTURE: Maya people are still alive today (millions of speakers). The living-culture system would correctly flag this.
- GOOD: "aztec", "maya" are in the `indigenousCultures` keyword list

---

### 9. British Museum (London)
**Coverage tier:** Full profile in museum-profiles.ts + custom inspiration content  
**Inspiration content:** Custom English content exists

| Criterion | Grade | Notes |
|-----------|-------|-------|
| Tone localization | A- | English is the primary language, well-handled |
| Historical framing | B (was D, fixed) | **FIXED:** "World's attic" framing was trivializing. Rosetta Stone "emotional hook" was casual about colonial extraction. Now acknowledges complex acquisition histories. |
| Human-guide quality | B+ | Inspiration content is engaging. Museum-profiles.ts acknowledges "complex histories of acquisition" which is good. |
| Cultural sensitivity | A- | contestedNameIndicators include "elgin", "parthenon marbles", "benin bronzes". **FIXED:** These were being detected but silently dropped due to missing return value. |

**Flags:**
- **FIXED P0:** `detectSensitivityNeeds()` was calculating `needsContestedNameNote` for Parthenon/Benin Bronzes but not returning it
- **FIXED P1:** "World's attic" headline replaced with honest framing
- **FIXED P1:** Rosetta Stone teaser now includes colonial acquisition context
- GOOD: museum-profiles.ts importance text already said "complex histories of acquisition"
- GOOD: "Parthenon Sculptures" (not "Elgin Marbles") used in highlights

---

### 10. Hermitage Museum (Russia)
**Coverage tier:** Has profile in museum-profiles.ts, no custom inspiration  
**Inspiration content:** Generic templates only

| Criterion | Grade | Notes |
|-----------|-------|-------|
| Tone localization | D | Russian is not a supported language |
| Historical framing | B- | The collection includes WWII trophy art and tsarist-era imperial acquisitions. No awareness of either. |
| Human-guide quality | N/A | No specific inspiration content |
| Cultural sensitivity | B | General framework applies |

**Flags:**
- MISSING: Russian is not a supported language
- POLITICAL SENSITIVITY: The museum is associated with the tsarist regime and Soviet era. "Winter Palace of the Russian Tsars" in the description is factual but contextually loaded.
- TROPHY ART: The Hermitage holds art seized from Nazi Germany (some of which was itself looted). No system awareness.

---

## Consolidated Findings

### Critical Fixes Applied

| # | Severity | File | Issue | Fix |
|---|----------|------|-------|-----|
| 1 | **P0** | `world-museums.ts` | ZERO African museums in entire database | Added 6 African museums (Zeitz MOCAA, Iziko, Apartheid Museum, National Museum Lagos, Grand Egyptian Museum, Nairobi National Museum) |
| 2 | **P0** | `cultural-sensitivity.ts` | `detectSensitivityNeeds()` calculates `needsContestedNameNote` but never returns it — objects like "Benin Bronzes" and "Elgin/Parthenon Marbles" were detected but silently dropped | Added `needsContestedNameNote` to return type and return object |
| 3 | **P1** | `inspiration-mode.ts` | British Museum headline "The world's attic" trivializes colonial acquisition | Replaced with "Millions of objects. Thousands of cultures. Complicated histories." |
| 4 | **P1** | `inspiration-mode.ts` | Rosetta Stone teaser casually omits colonial extraction context | Added Napoleon's campaign context and the "story in itself" framing |
| 5 | **P1** | `inspiration-mode.ts` | Temple of Dendur described as a casual "gift" without geopolitical context | Added Aswan Dam context and questions about displacement |
| 6 | **P1** | `inspiration-mode.ts` | Vatican Museums "defined Western art" framing assumes Western canon as default | Changed to "shaped centuries of art and architecture" |
| 7 | **P1** | `inspiration-mode.ts` | Met headline "Every civilization" is overstatement | Changed to "Cultures across time" |
| 8 | **P1** | `museum-profiles.ts` | Met importance uses "masterpieces from every civilization" | Changed to "masterpieces from cultures spanning 5,000 years" |
| 9 | **P1** | `museum-profiles.ts` | Louvre importance uses "civilization" as singular/linear concept | Changed "human civilization" to "human history" |
| 10 | **P1** | `narrative-arc.ts` | "power-beauty" theme resolution mentions only "kings, merchants, popes, revolutionaries" — exclusively European | Changed to "emperors and scholars, patrons and revolutionaries — across cultures" |
| 11 | **P1** | `narrative-arc.ts` | "human-journey" resolution uses "ancient hands to modern brushstrokes" implying linear Western progress | Changed to "oldest surviving marks to newest creations" with cultural diversity acknowledgment |
| 12 | **P1** | `narrative-arc.ts` | "revolution" resolution uses "revolutionaries with brushes instead of swords" — European Romantic trope | Changed to universal framing: "people who saw the world as it was and imagined it as it could be" |
| 13 | **P1** | `museum-profiles.ts` | `getCategoryLabel` missing "memorial" category (existed in type but not in label map) | Added memorial category labels |

### Documented Issues (Not Fixed — Require Architectural Work)

| # | Severity | Issue | Recommendation |
|---|----------|-------|----------------|
| 1 | **P2** | All 8 narration adapters (en/es/he/fr/de/zh/ja/ar) are skeleton implementations — they return `intent` unchanged | Implement actual cultural adaptation logic for each adapter |
| 2 | **P2** | Personality moments only reference Western artists (Monet, Van Gogh, Picasso) | Add anecdotes for: Hokusai, Hiroshige, calligraphy masters, Mughal miniature painters, Benin bronze casters |
| 3 | **P2** | No Hindi, Portuguese, Russian, Korean, Turkish, or Swahili language support | Prioritize Portuguese (Brazil) and Hindi (India) as next languages |
| 4 | **P2** | Sacred keywords missing: "shinto", "mosque", "quran", "minaret", "mihrab", "torii", "mandala" | Expand sacred keyword detection |
| 5 | **P2** | No museum-level sensitivity framing — only exhibit-level | Add museum-level context (e.g., "This museum's collection was largely assembled during the colonial era") |
| 6 | **P2** | Islamic aniconism (avoidance of figurative representation) not in sensitivity system | Add detection and appropriate narration for non-figurative art traditions |
| 7 | **P2** | No political sensitivity detection for contested territories/sovereignty | Add awareness for Jerusalem, Taiwan/China, Kashmir contexts |

---

## Cultural Risk Matrix

| Risk Category | Tokyo | Forbidden City | National Museum India | MIA Doha | Louvre AD | Israel Museum | MASP | Antropología | British Museum | Hermitage |
|---|---|---|---|---|---|---|---|---|---|---|
| **Colonial framing** | Low | Low | HIGH | Low | Medium | Medium | Medium | HIGH | CRITICAL | Medium |
| **Sacred object mishandling** | Medium | Medium | HIGH | HIGH | Low | HIGH | Low | HIGH | HIGH | Low |
| **Tone mismatch** | HIGH | HIGH | HIGH | HIGH | HIGH | Low | HIGH | Medium | Low | HIGH |
| **Western-centric bias** | Medium | Medium | Medium | Medium | HIGH | Low | Medium | Medium | HIGH | Medium |
| **Political sensitivity** | Low | HIGH | Medium | Low | Medium | HIGH | Low | Medium | HIGH | HIGH |
| **Language gap** | HIGH | Medium | HIGH | Medium | Medium | Low | HIGH | Medium | Low | HIGH |
| **Representation issues** | Low | Low | Medium | Low | Low | Medium | Medium | HIGH | HIGH | Low |

Legend: CRITICAL = Hard fail likely | HIGH = Significant risk | Medium = Manageable with care | Low = Minimal risk

---

## Localization Rules (Not Translations)

These rules define HOW the guide should behave differently across cultural contexts — they are behavior rules, not word replacements.

### Rule 1: Formality Calibration
```
IF museum.country IN [Japan, South Korea, China, India, Gulf States]:
  tone.formality = "elevated"
  avoid: casual slang, first-name-basis familiarity, self-deprecating humor
  prefer: respectful distance, indirect suggestions, observational invitations
  
IF museum.country IN [USA, UK, Australia, Netherlands]:
  tone.formality = "conversational"
  allow: gentle humor, direct engagement, personal opinions
  
IF museum.category == "memorial":
  tone.formality = "elevated"
  humor.allowed = false
  tone.register = "reverent"
```

### Rule 2: Humor Suppression by Context
```
SUPPRESS humor when:
  - museum.category == "memorial"
  - exhibit.sensitivityLevel == "high"
  - exhibit.culturalContext.type IN ["sacred", "colonial", "repatriation"]
  - museum.id IN ["apartheid-museum", "holocaust-museums", "memorial-museums"]
  
ALLOW humor when:
  - museum.category IN ["contemporary", "science"]
  - exhibit.sensitivityLevel == "standard"
  - cultural context is low-stakes (still life, landscape, abstract art)
```

### Rule 3: Acquisition Framing
```
IF exhibit.acquisition == "colonial" OR exhibit.acquisition == "contested":
  REQUIRED: acknowledge acquisition complexity
  FORBIDDEN: "This came to us" (implies rightful ownership)
  FORBIDDEN: "We have" (possessive framing)
  PREFER: "This is here because..." (neutral)
  PREFER: "How this arrived is part of the story" (honest)
  
IF museum.id IN ["british-museum", "louvre", "met", "hermitage"]:
  REQUIRED: museum-level acquisition context in tour introduction
  NOT REQUIRED: repeat for every object (exhausting)
```

### Rule 4: Sacred Object Protocol
```
IF exhibit.culturalContext.type == "sacred":
  pace: SLOWER
  tone: REVERENT
  REQUIRED: acknowledge original sacred purpose
  REQUIRED: note living-culture if applicable
  FORBIDDEN: "beautiful artifact" (reduces sacred to decorative)
  FORBIDDEN: casual observation prompts ("check out this cool mask")
  PREFER: "This was made for..." (purpose-first)
  PREFER: "The people who created this..." (humanity-first)
  
IF exhibit.origin IN [currently_living_indigenous_culture]:
  REQUIRED: living-culture acknowledgment
  FORBIDDEN: past-tense framing ("these people believed...")
  PREFER: present-tense ("this tradition continues...")
```

### Rule 5: "Civilization" Language
```
FORBIDDEN in all content:
  - "primitive" (always)
  - "tribal art" (use "art from [specific culture]")
  - "the Orient" / "Oriental" (use specific region/country)
  - "exotic" (when describing non-Western art)
  - "discovered" (when meaning "encountered by Europeans")
  - "civilization" (singular, implying one trajectory)
  
ALLOWED:
  - "civilizations" (plural, acknowledging multiplicity)
  - "cultures" (preferred over "civilizations")
  - "traditions" (when describing artistic/spiritual practices)
  - "peoples" (when describing groups with agency)
```

### Rule 6: Contested History Protocol
```
IF exhibit.topic involves contested_history:
  REQUIRED: present multiple perspectives
  REQUIRED: acknowledge what is uncertain
  FORBIDDEN: taking sides on sovereignty disputes
  FORBIDDEN: definitive statements on contested attribution
  FORBIDDEN: using one side's terminology as if neutral
  
  PATTERN: "Some see this as [A]. Others understand it as [B]. 
            Both perspectives have evidence. What do you see?"
```

---

## Safe "Universal Respectful Voice" Fallback

When the system encounters a museum or exhibit with:
- No cultural-specific adaptation available
- Unknown sensitivity requirements
- Mixed or conflicting cultural signals

**The Universal Respectful Voice operates on these principles:**

### Voice Character
- **Curious, not authoritative** — "I find this fascinating" rather than "This is important"
- **Observational, not interpretive** — "Notice how..." rather than "This means..."
- **Humble about knowledge** — "What we understand is..." rather than "This is..."
- **Present-focused** — "What do you see?" rather than "In 1642..."
- **Human-first** — "Someone made this" rather than "This artifact dates to..."

### Sentence-Level Rules
1. **Never assume cultural knowledge** — don't assume the visitor knows what a "torii gate" or "mihrab" is
2. **Never assume cultural values** — don't assume beauty standards, spiritual beliefs, or historical perspectives
3. **Never use comparative hierarchy** — never imply one culture's art is more "advanced" than another's
4. **Always acknowledge the maker** — every object was made by a person with intentions, skills, and a life
5. **Default to questions** — "What do you notice?" is always safe; "This represents..." often isn't

### Template: Universal Opening
```
"We're about to see something made by [people/a person] from [place], 
[time period if known]. I'll share what I know, point out what I find 
interesting, and be honest about what I don't know. Let's take our time."
```

### Template: Universal Sacred/Sensitive Object
```
"This was created for a purpose beyond what we see in a museum. 
[If known: It was made for sacred/ceremonial/spiritual use.] 
The people who made this had their own deep relationship with it. 
Let's approach it with that awareness."
```

### Template: Universal Acquisition Context
```
"How this came to be in this museum is a story worth knowing. 
[If colonial: It arrived during a period of unequal power between nations.]
[If contested: There are ongoing conversations about where it belongs.]
[If gift: It was given to this museum by...]
[If unknown: The full story of how it got here isn't always clear.]"
```

### Template: Universal Closing
```
"What we've seen today was made by people — with hopes, skills, 
beliefs, and stories of their own. Some of those stories we know. 
Some we can only guess at. But everything here was made with intention. 
Thank you for being present with it."
```

---

## Verification

- **TypeScript compilation:** Zero new errors (pre-existing errors in `use-error.ts` and `tour-quality.test.ts` unchanged)
- **Linter:** Zero new warnings on all modified files
- **Files modified:** 5 files, 13 fixes applied
  - `src/lib/cultural-sensitivity.ts` — P0 bug fix (contested-name detection)
  - `src/lib/providers/world-museums.ts` — P0 coverage fix (6 African museums added)
  - `src/lib/inspiration-mode.ts` — 5 P1 framing fixes
  - `src/lib/museum-profiles.ts` — 3 P1 framing fixes + 1 bug fix
  - `src/lib/narrative-arc.ts` — 3 P1 framing fixes

---

## Conclusion

The system's cultural sensitivity architecture is **well-designed** at the code level — the types, detection keywords, contextual phrases, and multi-perspective conflict handling are thoughtfully constructed. The critical issues are:

1. **Content gaps** — non-Western museums have almost no specific content, relying on generic templates that default to Western museum-going assumptions
2. **Unimplemented adapters** — the narration adapter layer has the right architecture but zero actual implementation, meaning a tour in Japanese has the same casual American tone as a tour in English
3. **Framing blind spots** — several museum descriptions and inspiration texts used language that, while common in tourism marketing, trivializes complex colonial histories

The fixes applied address the most acute risks. The documented P2 issues require sustained development effort to resolve but do not constitute hard fails.

**Hard Fail Status:** Two hard fails identified and remediated. No remaining hard fails.
