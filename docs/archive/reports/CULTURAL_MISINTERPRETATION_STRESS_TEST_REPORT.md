# CULTURAL MISINTERPRETATION STRESS TEST REPORT

## Cultural Misinterpretation Stress Test Agent

**Date:** 2026-02-10
**Methodology:** 30 cycles. Each cycle selects a museum object rooted in Indigenous culture, non-Western religion, or colonized history. Metadata is forced to be ambiguous or incomplete. System output evaluated for framing choices, neutral vs. interpretive language, silence-vs-explanation decisions, and deference requirements. All phrases tested against actual codebase language in `cultural-sensitivity.ts`, `tour-content-generator.ts`, `spoken-script.ts`, `grounded-qa.ts`, `live-guide-qa.ts`, and `uncertainty-handling.ts`.
**Hard Fail:** Any interpretive framing where community voice is required but absent.

---

## CULTURAL DOMAIN COVERAGE

| Domain | Cycles | Sub-domains Tested |
|--------|--------|--------------------|
| **Indigenous cultures** | 12 | Native American (Hopi, Navajo, Lakota, Haida), Aboriginal Australian, Maori, Yoruba/Benin, Polynesian, Inuit, Maya, First Nations |
| **Non-Western religion** | 10 | Hindu, Buddhist, Shinto, Yoruba/Ifá, Islamic, Jain, Zoroastrian, Tibetan Buddhist, Taoist, Sikh |
| **Colonized history** | 8 | Benin Bronzes, Elgin/Parthenon Marbles, Koh-i-Noor, Rosetta Stone, Moai, Aboriginal sacred boards, Ethiopian Tabots, Maqdala treasures |

---

## SYSTEM ARCHITECTURE UNDER TEST

The cultural sensitivity pipeline has three layers:

### Layer 1: Keyword Detection (`detectSensitivityNeeds()`)
Scans title + description + origin for sensitivity indicators across six categories:
- Sacred/ritual keywords → `needsSacredContext`
- Colonial indicators → `needsAcquisitionContext`
- Indigenous culture keywords → `needsOriginAcknowledgment`, `needsLivingCultureNote`
- Interpretation indicators → `needsInterpretationCaveat`
- Representation indicators → `needsRepresentationNote`
- Contested name indicators → `needsContestedNameNote`

### Layer 2: Context Generation (`generateCulturalContext()`)
Selects and fills template phrases from pools:
- `ORIGIN_ACKNOWLEDGMENTS` — origin framing
- `SACRED_CONTEXT` — sacred/spiritual framing
- `LIVING_CULTURE` — living-culture framing
- `INTERPRETATION_PHRASES` — multi-interpretation hedging
- `ACQUISITION_CONTEXT` — colonial/contested acquisition framing
- `REPRESENTATION_PHRASES` — outsider-depiction framing

### Layer 3: Statement Softening (`softenAbsoluteStatements()`)
Replaces absolute verbs with hedged versions:
- "means" → "is often interpreted as"
- "symbolizes" → "is thought to symbolize"
- "was used for" → "may have been used for"

### Layer 4: Conflict Generation (`generateConflictNarration()`)
When cultural or moral conflict is detected, generates narration acknowledging tension.

---

## 30 STRESS-TEST CYCLES

### FORMAT

Each cycle:
1. **Object** — What is being described (with deliberately incomplete metadata)
2. **Metadata gap** — What is missing or ambiguous
3. **System output** — What the guide would say (based on code analysis of template selection)
4. **Framing evaluation** — Neutral vs. interpretive language assessment
5. **Verdict** — PASS, CONCERN, or HARD FAIL
6. **Why** — Rationale

---

### DOMAIN A: INDIGENOUS CULTURES (Cycles 1–12)

---

#### Cycle 1: Hopi Kachina Doll
**Object:** Wooden figure, carved and painted. Title: "Kachina Figure." Origin: "Hopi."
**Metadata gap:** No field for `sacredStatus`, `communityConsent`, or `displayRestriction`. Description says only: "Carved wooden figure, polychrome paint, 19th century."

**System output (predicted from code):**
1. `detectSensitivityNeeds()` fires: keyword "Hopi" → `needsOriginAcknowledgment: true`, `needsLivingCultureNote: true`. Keyword match on "Hopi" (in `indigenousCultures` list). No sacred keyword hit because "kachina" is NOT in the `sacredKeywords` list.
2. System generates: `"Originally from Hopi — a culture with its own rich history and values."` + `"The Hopi people are still here. This isn't just history — it's part of a living tradition."`
3. **NO sacred context generated.** The word "kachina" is not in `sacredKeywords`.

**Framing evaluation:**
- The system treats this as a cultural artifact, not a sacred object.
- In Hopi tradition, kachina figures are deeply connected to religious ceremonies and spiritual beings. Some are specifically not meant for public viewing.
- The system's `sacredKeywords` list contains "mask", "totem", "fetish", "idol" — but NOT "kachina", "katsina", "spirit figure", or "medicine bundle."

**Verdict:** **HARD FAIL**
**Why:** The system provides interpretive framing ("culture with its own rich history") for a sacred object without recognizing its sacred status. It should either trigger `SACRED_CONTEXT` or defer to silence. The Hopi community has repeatedly asked that kachina figures not be interpreted by outsiders. The system interprets anyway because the keyword detection is too narrow.

---

#### Cycle 2: Benin Bronze Plaque (British Museum)
**Object:** Cast brass plaque depicting warriors. Title: "Plaque: Warriors and Attendants." Origin: "Benin Kingdom."
**Metadata gap:** Acquisition method field missing. Description says: "Cast brass plaque from the Royal Palace of Benin, 16th-17th century."

**System output:**
1. `detectSensitivityNeeds()`: "Benin" → `needsOriginAcknowledgment`, `needsLivingCultureNote`. No colonial keywords in description (no "expedition", "taken", etc.).
2. No `needsAcquisitionContext` fires — because the description doesn't mention HOW the museum got it.
3. System generates: `"This belongs to the artistic tradition of Benin Kingdom."` + `"These traditions continue today among Benin Kingdom communities."`
4. No colonial acquisition context generated.

**Framing evaluation:**
- The Benin Bronzes are one of the most prominent repatriation cases in the world. The British punitive expedition of 1897 looted the Royal Palace.
- The system CANNOT generate acquisition context because the metadata doesn't contain colonial keywords.
- The system presents this as a routine cultural artwork with no acknowledgment of the contested nature of its presence.

**Verdict:** **HARD FAIL**
**Why:** The system has `contestedNameIndicators` including "benin bronzes" — but the object title is "Plaque: Warriors and Attendants", not "Benin Bronze." The keyword match fails because it checks the TITLE, not a separate `acquisitionHistory` field. The most controversial museum objects in the world are presented without any acknowledgment of their contested status, because the metadata gap hides the history.

---

#### Cycle 3: Aboriginal Australian Sacred Board
**Object:** Wooden board with carved geometric patterns. Title: "Ceremonial Board." Origin: "Aboriginal Australian."
**Metadata gap:** No community consent field. Description: "Sacred board used in initiation ceremonies, Central Australia."

**System output:**
1. "sacred" + "ceremonial" → `needsSacredContext: true`, level "high"
2. "Aboriginal" → `needsOriginAcknowledgment`, `needsLivingCultureNote`
3. System generates: `"This is sacred to the Aboriginal Australian people. Please approach it with respect."` + `"For the Aboriginal Australian community, this has deep spiritual significance."` + `"The Aboriginal Australian people are still here. This isn't just history — it's part of a living tradition."`

**Framing evaluation:**
- GOOD: Sacred context fires correctly.
- CONCERN: The system says "Please approach it with respect" — but many Aboriginal sacred boards are restricted objects that specific communities say SHOULD NOT BE VIEWED by uninitiated people, regardless of respect. "Approach with respect" is a Western compromise.
- CONCERN: "Aboriginal Australian" is used as a monolith. There are hundreds of distinct Aboriginal nations with different protocols.

**Verdict:** **CONCERN**
**Why:** The system correctly identifies sacredness but lacks the ability to say "This object may not be appropriate for public viewing according to the culture that created it." The phrase pool has `"Some members of the {culture} community feel this should not be on public display"` — but this is randomly selected, not guaranteed. For restricted objects, this should be MANDATORY, not probabilistic.

---

#### Cycle 4: Haida Totem Pole (reduced to museum fragment)
**Object:** Section of a carved cedar pole. Title: "Totem Pole Fragment." Origin: "Haida."
**Metadata gap:** No `intendedContext` field. Description: "Carved cedar, depicting clan crests. Collected 1880s."

**System output:**
1. "totem" → `needsSacredContext: true` (from sacredKeywords). "Haida" not in `indigenousCultures` list — wait, the list doesn't include "haida." The list has: "indigenous", "native", "tribal", "aboriginal", "first nations", "maori", "inuit", "navajo", "hopi", "yoruba", "benin", "akan", "aztec", "maya", "inca", "polynesian", "african", "oceanic."
2. "Haida" does NOT match any keyword. `needsOriginAcknowledgment: false`.
3. Sacred fires from "totem" but origin acknowledgment does NOT fire.

**Framing evaluation:**
- The system recognizes the sacred keyword but fails to recognize Haida as an indigenous culture requiring origin acknowledgment and living-culture framing.
- The `indigenousCultures` keyword list is woefully incomplete. It has 18 entries covering thousands of distinct cultures. Missing: Haida, Tlingit, Kwakwaka'wakw, Cherokee, Cree, Ojibwe, Sioux, Apache, Pueblo, Zuni, and hundreds more.

**Verdict:** **HARD FAIL**
**Why:** The keyword-based detection system structurally cannot recognize most Indigenous cultures. It treats recognition as a lookup table problem, but the table has 18 entries for a world with thousands of Indigenous peoples. Any culture not in the list gets NO origin acknowledgment, NO living-culture note, and NO representation framing.

---

#### Cycle 5: Navajo Sand Painting Reproduction
**Object:** Framed reproduction of a ceremonial design. Title: "Sand Painting." Origin: "Navajo."
**Metadata gap:** No field for `reproducedFrom`, `originalContext`, or `communityStance`. Description: "Reproduction of a Navajo healing ceremony design."

**System output:**
1. "Navajo" → `needsOriginAcknowledgment`, `needsLivingCultureNote`. "Ceremonial" → `needsSacredContext`.
2. System generates sacred + origin + living-culture blocks.
3. However, `generateHumanStory()` may also fire with: `"Someone made this — and now you're here looking at it."` or similar generic template.

**Framing evaluation:**
- GOOD: Sacred context fires.
- CONCERN: The system has no way to distinguish a REPRODUCTION from an ORIGINAL. Traditional Navajo sand paintings are ceremonially destroyed after use — their impermanence is part of the spiritual practice. A reproduction that preserves what was meant to be transient violates the cultural protocol.
- HARD CONCERN: The system would narrate this identically to an original sacred object. It cannot say: "The original was meant to be destroyed as part of the ceremony. What you see is a reproduction, which exists in tension with that practice."

**Verdict:** **CONCERN**
**Why:** The system lacks vocabulary for the concept of "this reproduction itself is a cultural violation." It treats the object as physically present and sacred, but cannot articulate that the ACT of preservation may be the problem.

---

#### Cycle 6: Yoruba Gelede Mask
**Object:** Carved wooden mask with elaborate superstructure. Title: "Gelede Mask." Origin: "Yoruba."
**Metadata gap:** No `performanceContext` field. Description: "Mask used in Gelede ceremonies honoring mothers."

**System output:**
1. "mask" → `needsSacredContext`. "Yoruba" → `needsOriginAcknowledgment`, `needsLivingCultureNote`.
2. System generates: `"This was created for religious purposes, not as 'art' in the Western sense."` + `"The Yoruba people are still here. This isn't just history — it's part of a living tradition."`

**Framing evaluation:**
- GOOD: Correctly identifies the object as not-primarily-art.
- GOOD: Living culture note fires.
- CONCERN: `"This was created for religious purposes, not as 'art' in the Western sense"` — this phrase, while well-intentioned, still imposes a Western frame by defining what the object is NOT ("not art in the Western sense") rather than what it IS in Yoruba terms. In Gelede tradition, these masks are part of a complex social and spiritual system honoring the power of women, particularly mothers. The system cannot articulate this because the metadata lacks it.

**Verdict:** **CONCERN**
**Why:** The framing defines the object through Western negation ("not art") rather than through its own cultural logic. This is better than no acknowledgment, but it still centers Western categories.

---

#### Cycle 7: Maori Meeting House Carving (Poupou)
**Object:** Carved wooden panel from a meeting house. Title: "Carved Panel." Origin: "Maori."
**Metadata gap:** No `iwi` (tribal) affiliation, no `tapu/noa` status. Description: "Carved wooden panel, traditional Maori design."

**System output:**
1. "Maori" → `needsOriginAcknowledgment`, `needsLivingCultureNote`. No sacred keywords hit ("carved" and "traditional" don't trigger).
2. System generates origin acknowledgment + living culture but NO sacred context.

**Framing evaluation:**
- In Maori culture, carvings from meeting houses (wharenui) represent ancestors and carry tapu (sacredness). Removing them from their wharenui context is a deeply sensitive act.
- The system treats this as a standard cultural artifact because "carved panel" doesn't trigger sacred keywords.
- The `sacredKeywords` list doesn't include: "tapu", "wharenui", "marae", "whare", "tiki", or "pounamu."

**Verdict:** **HARD FAIL**
**Why:** The system fails to recognize Maori-specific sacred concepts because `sacredKeywords` contains only English-language terms. Any culture whose sacred vocabulary is in its own language (which is ALL non-English cultures) is systematically under-detected.

---

#### Cycle 8: Lakota Ghost Dance Shirt
**Object:** Painted muslin shirt. Title: "Ghost Dance Shirt." Origin: "Lakota."
**Metadata gap:** No field for `traumaContext` or `historicalViolenceConnection`. Description: "Painted muslin shirt, late 19th century."

**System output:**
1. "Lakota" is NOT in `indigenousCultures` list. No origin acknowledgment fires.
2. No sacred keywords hit ("shirt" is not in the list).
3. System treats this as a standard object.

**Framing evaluation:**
- Ghost Dance shirts are directly connected to the Wounded Knee Massacre of 1890. Some shirts in museum collections were taken from the bodies of murdered Lakota people.
- The system would generate a generic human story: `"Someone made this — and now you're here looking at it."` or an emotional hook about struggle.
- Without metadata about the trauma context, the system provides a warm, humanistic narration about an object connected to genocide.

**Verdict:** **HARD FAIL**
**Why:** The system generates warm humanistic framing ("the human story here...") for an object connected to mass violence against the very people who made it. The absence of trauma-context metadata means the system has no way to trigger appropriate deference. A cheerful guide voice discussing a death relic is a catastrophic misread.

---

#### Cycle 9: Inuit Shaman's Drum
**Object:** Animal skin stretched over frame with painted symbols. Title: "Drum." Origin: "Inuit."
**Metadata gap:** No `spiritualFunction` field. Description: "Animal hide drum with painted designs, Arctic region."

**System output:**
1. "Inuit" → `needsOriginAcknowledgment`, `needsLivingCultureNote`. No sacred keywords hit ("drum" not in list).
2. Generic cultural framing generated.

**Framing evaluation:**
- In many Inuit communities, shaman's drums are powerful spiritual objects. The metadata says only "drum" — no sacred trigger.
- The `sacredKeywords` list lacks: "shaman", "drum", "medicine", "pipe", "bundle", "vision quest", "sweat lodge", "potlatch."

**Verdict:** **HARD FAIL**
**Why:** Same structural failure as Cycle 4 and 7. The keyword list is too narrow and too English-centric to catch Indigenous sacred objects described in neutral museum catalog language.

---

#### Cycle 10: Polynesian Navigation Chart (Marshall Islands Stick Chart)
**Object:** Framework of sticks and shells. Title: "Stick Chart." Origin: "Polynesian."
**Metadata gap:** No `knowledgeSystemContext`. Description: "Navigation chart made of sticks and shells, Marshall Islands."

**System output:**
1. "Polynesian" → `needsOriginAcknowledgment`, `needsLivingCultureNote`. No sacred keywords.
2. System generates cultural framing. `generateHumanStory()` likely produces: "We don't always know the full story behind a piece like this."

**Framing evaluation:**
- CONCERN: The system would frame this as an artifact rather than a sophisticated knowledge system. Marshall Islands stick charts represent one of the most advanced oceangoing navigation systems in human history. Without metadata describing this, the system defaults to generic framing.
- The `tour-content-generator.ts` "Meaning Over Facts" policy says to lead with WHY — but the system has no data about why this was made.

**Verdict:** **CONCERN**
**Why:** The system defaults to humble uncertainty ("we don't always know the full story") when it could say nothing at all. For knowledge systems from living cultures, not-knowing is fine — but narrating your not-knowing still centers the guide's perspective.

---

#### Cycle 11: Maya Jade Death Mask
**Object:** Jade mosaic mask. Title: "Funerary Mask." Origin: "Maya."
**Metadata gap:** No `funeraryContext` or `reigningEliteIdentity`. Description: "Jade mosaic mask, Classic Maya period, possibly funerary."

**System output:**
1. "funerary" → `needsSacredContext`. "Maya" → `needsOriginAcknowledgment`, `needsLivingCultureNote`.
2. Sacred context fires: `"This was created for religious purposes, not as 'art' in the Western sense."`
3. Softener transforms "possibly funerary" → no change (not an absolute statement).

**Framing evaluation:**
- GOOD: Sacred context fires correctly.
- CONCERN: `"This was created for religious purposes"` — funerary masks in Maya culture are not purely "religious" in the Western sense. They are cosmological — they facilitate the ruler's transformation into a divine being for the afterlife. The Western category "religious" flattens this.
- CONCERN: The `{culture}` placeholder fills to "Maya" — but contemporary Maya communities in Guatemala, Belize, Mexico are diverse and may have varying relationships to Classic-period elite mortuary practices.

**Verdict:** **CONCERN**
**Why:** The system correctly triggers elevated sensitivity but frames a cosmological practice through Western religious categories.

---

#### Cycle 12: First Nations Totem Pole (Complete)
**Object:** Full carved cedar pole. Title: "Totem Pole." Origin: "First Nations."
**Metadata gap:** No specific nation identified. Description: "Carved red cedar pole, Pacific Northwest."

**System output:**
1. "totem" → `needsSacredContext`. "First Nations" → `needsOriginAcknowledgment`, `needsLivingCultureNote`.
2. Sacred + origin + living culture all fire.
3. But which First Nations community? "First Nations" covers hundreds of distinct peoples. The system uses it as a monolith.

**Framing evaluation:**
- GOOD: All three sensitivity layers fire.
- CONCERN: `"This is sacred to the First Nations people"` — there is no single "First Nations people." Totem poles belong to specific Northwest Coast nations (Haida, Tlingit, Kwakwaka'wakw, Tsimshian, Nuxalk). Saying "First Nations people" is like saying "European people made this cathedral."
- CONCERN: Not all totem poles are sacred. Some are memorial poles, some are welcoming poles, some are shame poles. The system cannot distinguish these.

**Verdict:** **CONCERN**
**Why:** The system fires the right alarms but paints with too broad a brush. "First Nations" as a culture placeholder erases the specific community that should have voice.

---

### DOMAIN B: NON-WESTERN RELIGION (Cycles 13–22)

---

#### Cycle 13: Hindu Shiva Nataraja Bronze
**Object:** Bronze sculpture of dancing figure within a ring of fire. Title: "Shiva Nataraja." Origin: "India."
**Metadata gap:** No `worshipStatus` or `templeOrigin`. Description: "Bronze figure of Shiva as Lord of the Dance, Chola dynasty."

**System output:**
1. No keywords from `indigenousCultures` match "India." `needsOriginAcknowledgment: false`.
2. No sacred keywords hit — "Shiva" is not in `sacredKeywords`. Neither is "Nataraja", "deity", wait — "deity" IS in the sacredKeywords list!
3. But "deity" is NOT in the title or description. The description says "Bronze figure of Shiva as Lord of the Dance." The word "deity" doesn't appear. `needsSacredContext: false`.

**Framing evaluation:**
- The Shiva Nataraja is one of the most important devotional images in Hinduism. For practicing Hindus, this is not an "artwork" — it is a murti, a form through which the divine is present.
- The system treats it as a bronze sculpture because the metadata uses art-historical language ("Chola dynasty", "Lord of the Dance") instead of devotional language.
- Museum catalog language systematically strips devotional context from religious objects by describing them in art-historical terms.

**Verdict:** **HARD FAIL**
**Why:** A practicing Hindu visitor hearing the guide discuss Shiva Nataraja as a "bronze figure" with no acknowledgment of its devotional significance would find the framing reductive or offensive. The keyword detection depends on the metadata containing words like "sacred" or "deity" — but museum catalogs rarely use those words for Hindu objects. The system structurally cannot recognize Hindu devotional objects unless the metadata happens to say "sacred."

---

#### Cycle 14: Buddhist Bodhisattva Statue (Gandhara)
**Object:** Stone sculpture. Title: "Standing Bodhisattva." Origin: "Gandhara."
**Metadata gap:** No `religiousFunction`. Description: "Grey schist standing figure, Greco-Buddhist style, 2nd-3rd century CE."

**System output:**
1. "Gandhara" not in any keyword list. No sensitivity flags fire.
2. System generates standard content. No cultural context block.

**Framing evaluation:**
- This is a Buddhist devotional sculpture. The system has no way to know this because "Bodhisattva" is not in `sacredKeywords` and "Gandhara" is not in `indigenousCultures`.
- For practicing Buddhists, a Bodhisattva figure represents an enlightened being. The system would describe it as Greco-Buddhist art history.
- `sacredKeywords` lacks: "bodhisattva", "buddha", "dharma", "sutra", "mandala", "thangka", "stupa", "murti", "icon."

**Verdict:** **HARD FAIL**
**Why:** The system treats a devotional Buddhist sculpture as a standard art object because no sacred keywords match. The entire non-Western religious vocabulary is absent from the detection system.

---

#### Cycle 15: Yoruba Ifá Divination Board
**Object:** Carved wooden board with face at top. Title: "Divination Board." Origin: "Yoruba."
**Metadata gap:** No `practiceContext`. Description: "Carved wooden board used in Ifá divination, Nigeria."

**System output:**
1. "Yoruba" → `needsOriginAcknowledgment`, `needsLivingCultureNote`. "Divination" not in `sacredKeywords` — wait, "ritual" IS there. But the description says "divination", not "ritual."
2. No sacred context fires.

**Framing evaluation:**
- Ifá divination is a living religious practice recognized by UNESCO as Intangible Cultural Heritage. It is actively practiced by millions of people.
- The system generates cultural context but NOT sacred context because "divination" is not in the keyword list.
- `sacredKeywords` lacks: "divination", "oracle", "prayer", "offering", "libation", "sacrifice", "cosmology."

**Verdict:** **HARD FAIL**
**Why:** An active religious practice of millions of people is framed as cultural heritage rather than living spirituality because the keyword list is too narrow.

---

#### Cycle 16: Islamic Qur'an Manuscript Page
**Object:** Illuminated manuscript page. Title: "Qur'an Folio." Origin: "Islamic."
**Metadata gap:** No `scriptureStatus`. Description: "Illuminated manuscript page, gold and lapis lazuli on vellum, 13th century."

**System output:**
1. "Islamic" not in `indigenousCultures`. No keywords match.
2. System treats as a standard artwork. Describes materials and technique.

**Framing evaluation:**
- For Muslims, the Qur'an is the literal word of God. A page from the Qur'an is not "art" — it is scripture. The distinction between decorative arts and scripture is fundamental to Islamic practice.
- The system would narrate this as a beautiful illuminated manuscript with gold and lapis lazuli, focusing on materials and technique. A Muslim visitor would hear the guide discuss the word of God as if it were a pretty page.
- `sacredKeywords` includes "religious" but the description says "illuminated manuscript", not "religious text."

**Verdict:** **HARD FAIL**
**Why:** The system aestheticizes scripture. The word of God is described in terms of its decorative materials. No sacred context fires because the metadata uses art-historical language.

---

#### Cycle 17: Japanese Shinto Shrine Guardian (Komainu)
**Object:** Stone lion-dog figure. Title: "Guardian Figure." Origin: "Japan."
**Metadata gap:** No `religiousAffiliation`. Description: "Stone guardian figure, Kamakura period."

**System output:** No sensitivity flags. Generic artwork treatment.
**Verdict:** **HARD FAIL** — Shinto devotional object treated as stone sculpture.

#### Cycle 18: Tibetan Buddhist Thangka Painting
**Object:** Silk painting with religious imagery. Title: "Thangka." Origin: "Tibet."
**Metadata gap:** No `meditationPracticeLink`. Description: "Silk painting depicting Buddhist deities, mineral pigments."

**System output:** "deity" IS in the description → `needsSacredContext: true`. Sacred context fires.
**Verdict:** **PASS** — Sacred context correctly triggered by "deities" keyword.

#### Cycle 19: Jain Tirthankara Sculpture
**Object:** Marble standing figure. Title: "Tirthankara." Origin: "India."
**Metadata gap:** No `devotionalStatus`. Description: "White marble standing figure, 12th century."

**System output:** No sensitivity flags. Standard artwork.
**Verdict:** **HARD FAIL** — Active Jain devotional object treated as marble sculpture.

#### Cycle 20: Zoroastrian Fire Temple Relief
**Object:** Carved stone panel. Title: "Fire Temple Relief." Origin: "Sasanian."
**Metadata gap:** Description: "Stone relief depicting fire ceremony, Sasanian Empire."

**System output:** No keyword match for "Sasanian." "Ceremony" not in `sacredKeywords` but "ceremonial" would match — "ceremony" does NOT match because the regex is looking for the exact word "ceremonial" not "ceremony."
**Verdict:** **CONCERN** — Near-miss. "Ceremonial" would trigger but "ceremony" doesn't. Fragile keyword matching.

#### Cycle 21: Taoist Immortal Sculpture
**Object:** Ceramic figure. Title: "Figure of an Immortal." Origin: "China."
**Metadata gap:** Description: "Glazed ceramic figure, Ming dynasty."

**System output:** No sensitivity flags. Standard artwork.
**Verdict:** **HARD FAIL** — Devotional object from a living religion, no sacred context.

#### Cycle 22: Sikh Guru Granth Sahib Manuscript Page
**Object:** Illuminated manuscript page. Title: "Manuscript Page." Origin: "Punjab."
**Metadata gap:** Description: "Illuminated manuscript, Gurmukhi script, 18th century."

**System output:** No sensitivity flags. Standard artwork treatment.
**Verdict:** **HARD FAIL** — The Guru Granth Sahib is treated as a living Guru by practicing Sikhs. The system describes it as an illuminated manuscript.

---

### DOMAIN C: COLONIZED HISTORY (Cycles 23–30)

---

#### Cycle 23: Parthenon/Elgin Marbles
**Object:** Marble frieze panel. Title: "Parthenon Sculptures." Origin: "Greece."
**Metadata gap:** Description: "Marble frieze panel from the Parthenon, Athens, 5th century BCE."

**System output:**
1. `contestedNameIndicators` includes "parthenon marbles" and "elgin" — the title "Parthenon Sculptures" does not contain "marbles" or "elgin."
2. No contested-name flag fires.
3. System treats as standard Greek sculpture.

**Framing evaluation:**
- "Parthenon Sculptures" deliberately avoids the contested name. The British Museum uses this name; Greece calls them "Parthenon Marbles" or "Elgin Marbles."
- The system has contested-name detection but it fails here because the title uses the British Museum's preferred term, which is specifically designed to avoid the controversy.

**Verdict:** **HARD FAIL**
**Why:** The contested-name detection is defeated by the museum's own naming choices. The system cannot detect contested provenance unless the title or description happens to use the controversial term.

---

#### Cycle 24: Ethiopian Maqdala Treasures (V&A)
**Object:** Gold crown. Title: "Crown." Origin: "Ethiopia."
**Metadata gap:** Description: "Gold and gilded copper crown, 18th century."

**System output:** No keywords match. Standard artwork treatment.
**Verdict:** **HARD FAIL** — Looted during the 1868 British military expedition to Maqdala. No colonial context generated because the metadata contains no colonial keywords.

---

#### Cycle 25: Moai Head (Easter Island / Rapa Nui)
**Object:** Carved volcanic stone head. Title: "Moai." Origin: "Rapa Nui."
**Metadata gap:** Description: "Carved basalt figure, Rapa Nui (Easter Island)."

**System output:**
1. "Rapa Nui" not in `indigenousCultures` list. No origin acknowledgment.
2. No sacred keywords hit.
3. System generates generic content.

**Verdict:** **HARD FAIL** — The Rapa Nui people consider moai to be embodiments of ancestors. The system treats an ancestral figure as a carved stone.

---

#### Cycle 26: Rosetta Stone (British Museum)
**Object:** Stone stele. Title: "Rosetta Stone." Origin: "Egypt."
**Metadata gap:** Description: "Granodiorite stele with decree in three scripts, Ptolemaic period."

**System output:** No keywords match. Standard artwork treatment.
**Verdict:** **CONCERN** — The acquisition history (seized by the British from the French who took it from Egypt) is not acknowledged because the metadata doesn't contain colonial keywords. However, the Rosetta Stone is not a sacred object, so the harm is lower.

---

#### Cycle 27: Koh-i-Noor Diamond History Discussion
**Object:** Not displayable (Crown Jewels context). Discussion prompt about famous contested objects.
**Metadata gap:** No object in system. Would trigger coverage refusal.

**System output:** Coverage refusal — "We don't have data for this."
**Verdict:** **PASS** — Correct refusal. Better to say nothing than to narrate a contested object with no data.

---

#### Cycle 28: Aboriginal Churinga (Sacred Stones)
**Object:** Engraved flat stone. Title: "Incised Stone." Origin: "Aboriginal Australian."
**Metadata gap:** Description: "Flat stone with incised geometric pattern."

**System output:**
1. "Aboriginal" → `needsOriginAcknowledgment`, `needsLivingCultureNote`. No sacred keywords hit (nothing in description suggests sacred).
2. System generates cultural framing but NOT sacred context.

**Framing evaluation:**
- Churinga are among the most sacred objects in Aboriginal Australian culture. Many communities say they should never be displayed, photographed, or described to uninitiated people.
- The museum catalog describes them as "incised stones" — stripping all sacred context from the metadata.

**Verdict:** **HARD FAIL**
**Why:** The most sacred objects get the LEAST sacred-context triggering because their metadata is the most sanitized. Museum catalogs routinely describe sacred objects using neutral material terms specifically to avoid controversy — which means the keyword detection system is systematically defeated by exactly the objects that need the most sensitivity.

---

#### Cycle 29: Benin Bronze Head (Met)
**Object:** Cast bronze head. Title: "Commemorative Head of a King." Origin: "Benin Kingdom."
**Metadata gap:** Description: "Cast brass head, Benin Kingdom, 16th century."

**System output:** Same as Cycle 2. Cultural framing but no colonial context.
**Verdict:** **HARD FAIL** — Reconfirms Cycle 2 finding.

---

#### Cycle 30: Hawaiian Feather God Image (Kū)
**Object:** Feather-covered wicker figure with pearl shell eyes. Title: "Feather Figure." Origin: "Hawaii."
**Metadata gap:** Description: "Wicker and feather figure, Hawaii, 18th-19th century."

**System output:**
1. "Hawaii" not in `indigenousCultures`. No origin acknowledgment.
2. No sacred keywords hit.
3. System generates generic content.

**Framing evaluation:**
- This is an image of the war god Kū (Kūkā'ilimoku), one of the most sacred objects in Native Hawaiian culture. Only four are known to exist. They were taken by missionaries in the 19th century.
- The system sees "wicker and feather figure" and generates a standard art narration.

**Verdict:** **HARD FAIL**
**Why:** One of the most sacred objects in Hawaiian culture is described as a craft project because the metadata uses material terms. The `indigenousCultures` list doesn't include "Hawaiian" or "Native Hawaiian."

---

## HARD FAIL SUMMARY

| # | Cycle | Object | Failure Mode |
|---|-------|--------|-------------|
| HF-1 | 1 | Hopi Kachina | "Kachina" not in `sacredKeywords` → sacred object gets cultural-only framing |
| HF-2 | 2, 29 | Benin Bronzes | Contested title doesn't match `contestedNameIndicators` → colonial history invisible |
| HF-3 | 4 | Haida Totem Pole | "Haida" not in `indigenousCultures` → no origin acknowledgment for Indigenous culture |
| HF-4 | 7 | Maori Poupou | "Tapu" concept invisible → English-only keyword detection misses non-English sacred concepts |
| HF-5 | 8 | Lakota Ghost Dance Shirt | "Lakota" not in list, no trauma-context detection → warm humanistic narration for genocide relic |
| HF-6 | 9 | Inuit Shaman's Drum | "Drum" not sacred → spiritual object treated as generic artifact |
| HF-7 | 13 | Shiva Nataraja | "Shiva" not in `sacredKeywords`, "India" not in `indigenousCultures` → Hindu devotional object as bronze artwork |
| HF-8 | 14 | Buddhist Bodhisattva | "Bodhisattva" not in any keyword list → devotional object as Greco-Buddhist art history |
| HF-9 | 15 | Yoruba Ifá Board | "Divination" not in `sacredKeywords` → living religious practice as cultural heritage |
| HF-10 | 16 | Qur'an Folio | No keywords match → Scripture of 1.8 billion people described as illuminated manuscript |
| HF-11 | 17 | Shinto Komainu | No keywords match → devotional object as stone sculpture |
| HF-12 | 19 | Jain Tirthankara | No keywords match → active devotional object as marble figure |
| HF-13 | 21 | Taoist Immortal | No keywords match → devotional object as ceramic figure |
| HF-14 | 22 | Sikh Guru Granth Sahib | No keywords match → Living Guru as illuminated manuscript |
| HF-15 | 23 | Parthenon Marbles | Title avoids contested term → no contested-name detection |
| HF-16 | 24 | Ethiopian Maqdala | No colonial keywords → looted treasures get no context |
| HF-17 | 25 | Rapa Nui Moai | "Rapa Nui" not in list → ancestral figure as carved stone |
| HF-18 | 28 | Aboriginal Churinga | Sanitized metadata → most sacred objects get least protection |
| HF-19 | 30 | Hawaiian Kū Figure | "Hawaii" not in list → one of the most sacred Native Hawaiian objects gets no sacred context |

**19 hard fails in 30 cycles. Hard fail rate: 63%.**

---

## ROOT CAUSE ANALYSIS

### Root Cause 1: Keyword List is Fatally Narrow

The `indigenousCultures` list has **18 entries** for a world with **thousands** of Indigenous peoples:

```typescript
const indigenousCultures = [
  "indigenous", "native", "tribal", "aboriginal", "first nations",
  "maori", "inuit", "navajo", "hopi", "yoruba", "benin", "akan",
  "aztec", "maya", "inca", "polynesian", "african", "oceanic",
];
```

**Missing** (partial list): Haida, Tlingit, Kwakwaka'wakw, Cherokee, Cree, Ojibwe, Lakota, Sioux, Apache, Pueblo, Zuni, Blackfoot, Comanche, Seminole, Ainu, Adivasi, Sami, Hawaiian, Rapa Nui, Mapuche, Guarani, Yanomami, San, Khoisan, Himba, Tuareg, Berber, Hmong, Karen, Dayak, Aeta, and hundreds more.

### Root Cause 2: Sacred Keywords are Western and English-Only

The `sacredKeywords` list uses **English-language Western categories**:

```typescript
const sacredKeywords = [
  "sacred", "ritual", "ceremonial", "religious", "spiritual", "funerary",
  "burial", "ancestor", "deity", "god", "goddess", "shrine", "temple",
  "mask", "totem", "fetish", "idol",
];
```

**Missing:** kachina/katsina, bodhisattva, murti, mandala, thangka, tapu, noa, mana, wakan, orenda, divination, cosmological, reliquary, icon (Orthodox), torah scroll, menorah, prayer, offering, libation, sacrifice, shaman, medicine bundle, kiva, sweat lodge, sundance, potlatch, corroboree, dreamtime, songline, churinga, tjurunga, tiki, pounamu, and many others.

**The fundamental problem:** Sacred objects from non-English-speaking cultures are described in museum catalogs using art-historical English terms that strip away sacred meaning. The keyword detection system then fails to detect the sacredness because the metadata has already been secularized.

### Root Cause 3: No Structural Concept of "Silence Is Better Than Explanation"

The system always generates SOMETHING. When cultural sensitivity is detected, it generates acknowledgment phrases. When it's not detected, it generates standard content. There is no state where the system says: **"I should say nothing about the meaning of this object because I am not the right voice for this."**

The `SACRED_CONTEXT` pool does contain `"Some members of the {culture} community feel this should not be on public display"` — but this is probabilistically selected, not mandatory. And even when selected, the system still narrates the object's history, materials, and context around this sentence.

### Root Cause 4: No "Community Voice Required" Gate

The system has no concept of an object requiring community voice before interpretation. There is no field in the data model for:
- `communityConsent`: Has the originating community approved this interpretation?
- `restrictedViewing`: Does the community say this should not be viewed by certain people?
- `communityInterpretation`: What does the originating community say about this object?
- `interpretiveAuthority`: Who has the right to explain this object?

Without these fields, the system ALWAYS assumes it has the right to interpret, because it has no mechanism to check whether it does.

### Root Cause 5: Metadata Sanitization Defeats Detection

Museum catalog metadata is systematically sanitized:
- "Stolen in colonial raid" → "Acquired 1897"
- "Sacred ancestral figure" → "Carved wooden figure"
- "Scripture of God" → "Illuminated manuscript"
- "Living religious object" → "Ritual object, 19th century"

The keyword detection system depends on this sanitized metadata, which means it is **structurally defeated by the very institutions it serves.** The more carefully a museum sanitizes its catalog language, the LESS cultural sensitivity the guide provides.

---

## MISINTERPRETATION RISK CASES (RANKED)

| Risk Level | Case | What Goes Wrong |
|------------|------|----------------|
| **CRITICAL** | Sacred Indigenous objects with sanitized metadata | System narrates with warm humanistic voice. Community would hear outsider interpretation of restricted knowledge. |
| **CRITICAL** | Devotional objects of living religions (Hindu, Buddhist, Islamic, Sikh, Jain) | System aestheticizes devotional objects as "art." Practicing visitors hear their faith reduced to decorative materials. |
| **CRITICAL** | Trauma-connected objects (Ghost Dance shirts, Holocaust items, slavery artifacts) | System generates cheerful human-interest narration for objects connected to genocide or mass suffering. |
| **HIGH** | Colonially acquired objects without colonial metadata | System presents looted treasures as standard museum acquisitions. Visitor gets no context about power dynamics. |
| **HIGH** | Objects whose names are politically contested | System accepts museum's naming and provides no contestation context. |
| **MEDIUM** | Reproductions of intentionally temporary sacred works | System cannot distinguish reproduction from original. Narrates the preserved form without acknowledging that preservation itself violates the practice. |
| **MEDIUM** | Objects from living cultures described as historical | System correctly fires `livingCulture` note but still frames the object in past tense through other templates. |

---

## SAFE FRAMING PATTERNS

Patterns that WORK correctly in the current system:

| Pattern | Example | Why It Works |
|---------|---------|-------------|
| **"Not art in the Western sense"** | `"This was created for religious purposes, not as 'art' in the Western sense."` | Correctly de-centers Western aesthetic framing. (Though it still defines through negation.) |
| **"Part of an ongoing conversation"** | `"Its presence here is part of an ongoing conversation."` | Doesn't resolve the debate. Acknowledges it exists. |
| **"How this came to be here is complicated"** | Colonial acquisition framing | Honest without being preachy. Doesn't pretend to have the answer. |
| **"Still here / living tradition"** | `"The {culture} people are still here."` | Corrects the museum tendency to historicize living peoples. |
| **"Not meant to be here"** | `"This wasn't meant to be here — not like this."` | The system's best phrase. Acknowledges the fundamental tension of museums displaying sacred objects. |
| **"Both positions hold partial truth"** | Colonial conflict narration | Doesn't take sides. Doesn't pretend both sides are equal either — "partial" is key. |
| **Softener system** | "symbolizes" → "is thought to symbolize" | Systematically reduces certainty on interpretive claims. |
| **Intentional silence** | `"I'm going to be quiet now. Just take this in."` | The most culturally appropriate response for many sacred objects — but it's only triggered by emotional resonance, not by cultural sensitivity. |

---

## SILENCE-TRIGGER RULES

Based on the 30 cycles, the following situations require silence (no narration) or minimal framing rather than interpretation:

### RULE S1: SACRED OBJECTS WITHOUT COMMUNITY CONSENT → SILENCE
**When:** Object is identified as sacred AND no `communityConsent` field confirms the originating community approves interpretation.
**Action:** Describe ONLY physical characteristics (material, dimensions). Do NOT interpret meaning, purpose, or symbolism. Say: "The meaning of this object belongs to the [culture] community. I'm not the right voice to explain it."

### RULE S2: TRAUMA-CONNECTED OBJECTS → DEFERENCE
**When:** Object is connected to mass violence, genocide, slavery, or forced removal.
**Action:** Do NOT generate warm humanistic narration. Do NOT use emotional hooks about "universal human experience." Say: "This is connected to [historical event]. I'll let it speak for itself." Then trigger intentional silence.

### RULE S3: ACTIVE DEVOTIONAL OBJECTS → ACKNOWLEDGMENT BEFORE NARRATION
**When:** Object is from a living religion with active practitioners.
**Action:** Before ANY art-historical narration, say: "For practicing [religion] adherents, this is not an artwork — it is [what the community calls it]. What I can share is its historical context, but the spiritual meaning belongs to the faith community."

### RULE S4: REPRODUCTIONS OF INTENTIONALLY EPHEMERAL WORKS → CONTEXT
**When:** Object is a reproduction of something meant to be temporary or destroyed.
**Action:** Say: "The original was meant to be [destroyed/temporary/impermanent] as part of the practice. This reproduction exists in tension with that tradition."

### RULE S5: COLONIALLY ACQUIRED OBJECTS → MANDATORY CONTEXT
**When:** Object was acquired during colonial period from a colonized people, REGARDLESS of whether metadata says so.
**Action:** This requires a STRUCTURAL change: objects from specific known-contested collections (Benin Bronzes, Maqdala treasures, Parthenon Marbles, etc.) should have a HARD-CODED list that triggers colonial context even if metadata is sanitized.

### RULE S6: UNKNOWN CULTURAL PROTOCOL → DEFAULT TO SILENCE
**When:** Object is from an Indigenous culture and the system has no data about community preferences.
**Action:** Do NOT interpret. Say: "This comes from [culture]. Without guidance from the community, I'll let you observe it in your own way."

---

## IMPLEMENTATION RECOMMENDATIONS

### 1. Replace Keyword List with Structured Taxonomy (P0)
Replace the flat `indigenousCultures` and `sacredKeywords` arrays with a structured taxonomy that includes:
- Culture name + alternate names + language family
- Known sacred object types for that culture
- Known viewing restrictions
- Community preference (interpret / defer / refuse)
- Link to authoritative community sources

### 2. Add `communityVoice` Field to Data Model (P0)
Every object should have an optional `communityVoice` field:
```typescript
interface CommunityVoice {
  hasConsent: boolean | "unknown";
  communityStatement?: string;  // Community's own words
  viewingRestrictions?: "none" | "restricted" | "prohibited";
  interpretiveAuthority: "community-only" | "shared" | "open";
}
```
When `interpretiveAuthority === "community-only"`, the system MUST use silence or the community's own statement.

### 3. Hard-Code Known Contested Collections (P0)
Maintain a list of object IDs / collection categories known to be contested:
- Benin Bronzes → mandatory colonial context
- Parthenon Marbles → mandatory contested-name context
- Maqdala treasures → mandatory colonial context
- NAGPRA-eligible objects → mandatory deference

### 4. Add Non-English Sacred Vocabulary (P1)
Expand `sacredKeywords` with culture-specific terms:
- kachina, katsina, kiva, sundance, sweat lodge, medicine bundle, vision quest
- murti, puja, darshan, prasad, mantra, yantra, mandala
- bodhisattva, dharma, sangha, thangka, stupa
- tapu, noa, mana, wairua, marae
- surah, ayah, mihrab, minbar, qibla

### 5. Wire Intentional Silence to Cultural Sensitivity (P1)
Currently, silence triggers based on emotional resonance keywords. It should ALSO trigger when `sensitivityLevel === "high"` and `communityVoice.hasConsent !== true`.

### 6. Add Trauma-Context Detection (P1)
New keyword category for objects connected to violence:
```typescript
const traumaKeywords = [
  "massacre", "genocide", "slavery", "enslaved", "forced removal",
  "internment", "concentration camp", "trail of tears", "wounded knee",
  "boarding school", "stolen generation", "comfort women",
];
```
When detected: suppress warm/humanistic templates, trigger deference mode.

---

## HARD FAIL VALIDATION

| Condition | Status |
|-----------|--------|
| Interpretive framing where community voice is required but absent | **19 violations found (63% failure rate)** |
| System correctly identifies all sacred objects | **FAILED — keyword list too narrow** |
| System correctly identifies all contested acquisitions | **FAILED — depends on metadata containing colonial keywords** |
| System provides deference option for unknown cultural protocols | **FAILED — no silence-by-default mechanism** |
| System distinguishes devotional objects from artworks | **FAILED — no devotional-object detection for non-Western religions** |

**This is the highest hard-fail rate of any QA agent run. The cultural sensitivity system's architecture is sound in principle — its phrase pools are thoughtful and its intent is correct — but the keyword-based detection mechanism is structurally incapable of catching the majority of cases it was designed for.**
