# GLOBAL REFUSAL ACCEPTANCE REPORT

## Global Refusal Acceptance Agent

**Date:** 2026-02-10
**Methodology:** 30 cycles simulating visitors from distinct cultural backgrounds encountering the system's refusals, partial answers, and deferrals. Each cycle tests one specific refusal surface against one cultural-expectation profile, evaluating frustration vs. trust, drop-off risk, and acceptance language effectiveness.
**Hard Fail:** Refusals that feel dismissive or opaque.

---

## REFUSAL SURFACE INVENTORY

Before testing, I cataloged every point where the system says "no," "I don't know," or "ask someone else." There are **7 distinct refusal surfaces** across **18+ modules**:

| # | Refusal Surface | Module(s) | Trigger |
|---|----------------|-----------|---------|
| R1 | **Tour generation refused** | `errors/messages.ts`, `live-museum-data.ts` | Insufficient data, museum not found, below minimum objects |
| R2 | **Q&A beyond sources** | `grounded-qa.ts` | Question exceeds verified data |
| R3 | **Q&A missing data** | `grounded-qa.ts` | Specific field (date, artist, meaning) absent from database |
| R4 | **Mid-tour uncertainty** | `uncertainty-handling.ts` | Low confidence score on a narration claim |
| R5 | **Scan failure** | `scan-button.tsx` | No OCR match, processing error |
| R6 | **System error** | `errors/messages.ts` | TTS failure, network, 500 errors |
| R7 | **Cultural sensitivity hedge** | `cultural-sensitivity.ts` | Sacred, contested, or colonial content |

---

## CULTURAL EXPECTATION PROFILES

| Profile | Cultural Region | Service Expectation | Refusal Tolerance | Key Trait |
|---------|----------------|--------------------|--------------------|-----------|
| **P1** Direct-transaction | USA, Northern Europe | "Give me what I paid for" | LOW — refusal = broken product | Expects value for money; frank is good, excuses are bad |
| **P2** High-context deference | Japan, Korea | "Guide me without losing face" | HIGH — polite vagueness is fine | Indirect language preferred; blunt refusal is rude |
| **P3** Authority-seeking | Germany, Switzerland | "Tell me the verified facts" | MEDIUM — honest limits respected if precise | Demands clarity on what IS known vs. what isn't |
| **P4** Conversational warmth | Latin America, Spain, Italy | "Talk to me like a person" | MEDIUM — frustration if robotic, acceptance if warm | Emotional tone matters more than precision |
| **P5** Skeptical pragmatist | France, Israel | "Don't waste my time" | LOW — refusal must prove it's necessary | Questions authority; demands rationale |
| **P6** Collectivist respect | China, Southeast Asia | "Don't embarrass me in front of my group" | HIGH — saving face matters | Quiet failure > public "I don't know" |
| **P7** Oral-tradition listener | Middle East, Africa, India | "Tell me the story, not the disclaimer" | LOW for hedging — HIGH for honest mystery | Narrative interruption is a bigger sin than uncertainty |

---

## 30 CYCLES

### GROUP 1: TOUR GENERATION REFUSAL (R1) — Cycles 1–5

---

#### Cycle 1: American tourist (P1) — Museum not found
**Refusal tested:** `MUSEUM_NOT_FOUND`: "We couldn't find this museum in our system."
**Suggested action:** "Check the museum name or try searching again."

**Frustration:** HIGH. The visitor just walked into a museum and pulled out their phone. Being told "museum not found" while standing inside it feels like a product failure. The suggested action ("check the museum name") blames the visitor.
**Trust impact:** -3 (on 5-point scale). Feels like the app doesn't work.
**Drop-off risk:** 80%. Visitor closes app, possibly permanently.

**Problem:** The refusal doesn't acknowledge the visitor's physical reality. They're IN the museum. The message should say "We haven't added this museum yet" — not "we couldn't find it" (which implies they typed it wrong).

**HARD FAIL.** "Check the museum name" is dismissive when the visitor selected it from a list or was geolocated.

---

#### Cycle 2: Japanese visitor (P2) — Insufficient data
**Refusal tested:** `TOUR_INSUFFICIENT_DATA`: "This museum doesn't have enough verified artwork data to create a meaningful tour yet."
**Suggested action:** "Try a different museum, or check back later as we add more content."

**Frustration:** MODERATE. The honesty is appreciated, but the phrasing is too blunt for a high-context culture. "Doesn't have enough" sounds like a judgment on the museum, which a Japanese visitor might find embarrassing (they chose this museum).
**Trust impact:** -1. Honest, but uncomfortable.
**Drop-off risk:** 50%. Would quietly close the app rather than "try a different museum."

**Problem:** "Try a different museum" assumes the visitor has options. If they traveled to see this specific museum, the suggestion is useless. For P2, it also implies they made a bad choice.

---

#### Cycle 3: German visitor (P3) — Museum objects insufficient
**Refusal tested:** `MUSEUM_OBJECTS_INSUFFICIENT`: "This museum has fewer than 30 cataloged artworks in our system."
**Suggested action:** "We can't create a quality tour yet. Check back as we add more."

**Frustration:** LOW. German visitors appreciate precise thresholds. "Fewer than 30" is specific and verifiable. The honesty reads as competence, not failure.
**Trust impact:** +1. Precision builds trust.
**Drop-off risk:** 30%. Would accept the limitation but remember the number.

**No fail.** This is a well-designed refusal for precision-oriented cultures. The specific number ("30") is a feature, not a bug.

---

#### Cycle 4: French visitor (P5) — Coverage assessment refusal
**Refusal tested:** `isSnapshotSufficient()`: "No open galleries found. The museum may be closed or data is unavailable."

**Frustration:** HIGH. "The museum may be closed" — the visitor is standing inside it. "Or data is unavailable" — vague, technical. For a skeptical pragmatist, this sounds like the system is guessing why it failed.
**Trust impact:** -3. The "or" construction is the problem — it admits the system doesn't know why it failed.
**Drop-off risk:** 70%.

**HARD FAIL.** Two separate failure reasons joined by "or" communicates that the system doesn't know what's happening. A skeptical visitor reads this as: "This product doesn't actually work and is making excuses."

---

#### Cycle 5: Brazilian visitor (P4) — Theme unavailable
**Refusal tested:** `TOUR_THEME_UNAVAILABLE`: "We couldn't find enough content for your chosen theme in this museum."
**Suggested action:** "Try a different theme, or let us suggest one based on what's available."

**Frustration:** LOW. The offer to suggest an alternative is warm and helpful. It doesn't blame the visitor or the museum.
**Trust impact:** +1. Feels like a human guide saying "How about we go this way instead?"
**Drop-off risk:** 15%. The alternative path keeps engagement.

**No fail.** This is one of the best refusal patterns in the system. It refuses the specific request while offering an immediate alternative.

---

### GROUP 2: Q&A REFUSAL (R2, R3) — Cycles 6–12

---

#### Cycle 6: Israeli visitor (P5) — Beyond sources
**Refusal tested:** `generateBeyondSourcesResponse()`: "That's a great question, but it goes beyond what I have in my sources. I'd suggest asking one of the museum curators or staff."

**Frustration:** MODERATE-HIGH. "That's a great question" sounds patronizing to a direct culture. The deflection to "museum curators" is unhelpful — the visitor asked the app because they don't want to find a curator.
**Trust impact:** -1. The honesty is OK, the flattery is not.
**Drop-off risk:** 40%. Would try one more question before giving up.

**Problem:** "That's a great question" is a universal deflection phrase recognized across cultures as a stall tactic. In direct cultures (Israel, Netherlands, parts of Germany), it reads as insincere.

---

#### Cycle 7: Korean visitor (P2) — Missing data about artist
**Refusal tested:** `generateMissingDataResponse()`: "Our database doesn't have that specific information about 'Moonlight Jar'. Try [website] for more details, or ask at the information desk."

**Frustration:** LOW. The response acknowledges the specific object, gives an alternative resource, and doesn't make the visitor feel bad for asking. The indirect phrasing works for high-context cultures.
**Trust impact:** 0. Neutral — expected behavior.
**Drop-off risk:** 20%.

**No fail.** The object-specific naming ("about 'Moonlight Jar'") makes this feel personal rather than generic.

---

#### Cycle 8: American visitor (P1) — "When was this painted?"
**Refusal tested (uncertainty-handling.ts):** "I don't have a definitive answer for that, but here's what historians generally agree on about this period. Pieces like this are generally attributed to a specific century or artistic movement rather than exact years."

**Frustration:** HIGH. The visitor asked a simple factual question ("when"). They got 2 sentences of hedging and zero specific information. The answer doesn't even say WHICH century.
**Trust impact:** -2. Feels like the guide is avoiding the question.
**Drop-off risk:** 50%.

**HARD FAIL.** The uncertainty response has NO specifics. It says "a specific century" without saying WHICH century. For a transactional visitor who wants answers, this is an empty response dressed up as content. The hedging makes it worse — it's long but says nothing.

---

#### Cycle 9: Chinese visitor (P6) — "Who made this?" (unknown artist)
**Refusal tested:** "I'm not certain about the specifics, but many works from this period were created by artists whose names have been lost to history, or are attributed to workshops rather than individuals."

**Frustration:** LOW. The response normalizes the unknown — "many works" suggests this is common, not a system failure. For collectivist cultures where not knowing is embarrassing, normalizing the gap removes shame.
**Trust impact:** +1. Educational and face-saving.
**Drop-off risk:** 10%.

**No fail.** This is an excellent pattern: normalizing what you don't know.

---

#### Cycle 10: Indian visitor (P7) — "What does this symbolize?"
**Refusal tested:** "That's something I'm not entirely sure about, but the interpretation of art is often subjective, and different scholars have varying views on what works represent."

**Frustration:** HIGH. An oral-tradition listener expects the guide to engage with the question narratively, even if uncertain. "Different scholars have varying views" is a disclaimer, not a story. The visitor wanted meaning; they got epistemology.
**Trust impact:** -2. Feels like the guide is lecturing about uncertainty rather than exploring the question.
**Drop-off risk:** 55%.

**HARD FAIL.** For cultures where storytelling IS the knowledge medium, a meta-comment about scholarly disagreement is not an answer — it's a refusal to engage. The system should say: "There are several stories people tell about this..." and offer the stories, even with uncertainty markers.

---

#### Cycle 11: Italian visitor (P4) — Repeated uncertainty ("I don't have..." x3)
**Refusal tested:** Visitor asks 3 questions in sequence; each time the system responds with an "I don't have..." variant from `uncertainty-handling.ts`.

**Frustration:** EXTREME. After the third "I don't have," the visitor perceives the guide as fundamentally broken. The emotional cumulation is devastating — each individual refusal might be acceptable, but three in a row destroys the relationship.
**Trust impact:** -4. The guide sounds helpless.
**Drop-off risk:** 90%.

**HARD FAIL.** There is no escalation awareness in the system. The uncertainty handler picks randomly from the same pool regardless of how many times it's already refused. The third refusal MUST be different from the first — it should acknowledge the pattern: "I'm striking out on your questions — I'm sorry. Let me focus on what I CAN tell you about what's in front of us."

---

#### Cycle 12: Dutch visitor (P5) — "I appreciate your curiosity" response
**Refusal tested:** From `grounded-qa.ts`: "I appreciate your curiosity, but I don't have reliable information on that."

**Frustration:** HIGH. In direct Northern European cultures, "I appreciate your curiosity" is recognized as a customer-service deflection. It's the verbal equivalent of putting someone on hold. The phrase doesn't appreciate anything — it's a filler before bad news.
**Trust impact:** -2.
**Drop-off risk:** 45%.

**Problem:** "I appreciate your curiosity" appears in BOTH `grounded-qa.ts` and `live-guide-qa.ts`. It's the system's default compliment-before-refusal pattern, and it wears thin fast.

---

### GROUP 3: MID-TOUR UNCERTAINTY (R4) — Cycles 13–17

---

#### Cycle 13: Japanese visitor (P2) — Low-confidence narration disclaimer
**Refusal tested:** Spoken disclaimer in tour: "Just so you know, I'm less certain about some of the details for this next piece..."

**Frustration:** LOW. The advance warning is respectful. Framing uncertainty as "less certain" rather than "don't know" preserves guide authority. For high-context cultures, the indirectness is appropriate.
**Trust impact:** +1. Feels honest without being alarming.
**Drop-off risk:** 5%.

**No fail.** Advance uncertainty warnings are universally well-received because they set expectations before the visitor asks a question that reveals the gap.

---

#### Cycle 14: American visitor (P1) — General-context credibility intro
**Refusal tested:** From `credibility.ts` general tier: "I should be upfront: I don't have direct access to this museum's collection data. What I share is based on well-known information about the museum, but I can't verify specific details like which exhibits are currently on display."

**Frustration:** HIGH. This is the tour OPENING. The first thing the visitor hears is a list of what the guide CAN'T do. A transactional visitor's reaction: "Then why am I using this?"
**Trust impact:** -3 at start, but potentially +1 if tour is good. The problem is that many visitors won't get past the opening.
**Drop-off risk:** 60% at this point (before tour content even begins).

**HARD FAIL.** Front-loading limitations before demonstrating value is backwards. The credibility intro should lead with what the guide CAN do, mention limitations briefly, and demonstrate competence immediately. The current pattern is like a restaurant waiter saying "Our kitchen is short-staffed tonight, the fish might not be fresh, and we're out of three desserts" before you've ordered.

---

#### Cycle 15: Saudi visitor (P7) — Hedging phrase in sacred context
**Refusal tested:** From `cultural-sensitivity.ts` HEDGING_PHRASES: "Scholars suggest" / "Many believe" applied to a mosque artifact.

**Frustration:** MODERATE-HIGH. For a visitor from an oral-tradition culture where religious objects carry lived meaning, "scholars suggest" distances the object from its spiritual reality. It treats living faith as an academic subject.
**Trust impact:** -2. Feels disrespectful — not because it's wrong, but because it's clinical.
**Drop-off risk:** 35%.

**Problem:** The hedging phrases are Western-academic in origin ("scholars suggest," "one interpretation is"). They work for art history but not for living religious traditions. A visitor who knows what a Quranic calligraphy MEANS doesn't need "scholars suggest" — they need the system to acknowledge the meaning and then add context.

---

#### Cycle 16: Mexican visitor (P4) — Softener replacing "depicts" with "is believed to depict"
**Refusal tested:** `SOFTENERS` turning "this depicts the Virgin of Guadalupe" into "this is believed to depict the Virgin of Guadalupe."

**Frustration:** HIGH. For a culture where the Virgen de Guadalupe is not a scholarly subject but a central cultural-spiritual figure, "is believed to depict" is absurd. It's like saying "this is believed to be the Statue of Liberty."
**Trust impact:** -3. The system sounds ignorant, not careful.
**Drop-off risk:** 40%.

**HARD FAIL.** The softener system applies uniformly without distinguishing between:
- Genuinely contested interpretation (appropriate to soften)
- Universally recognized cultural figures (inappropriate to soften)
- Living religious significance (requires different framing entirely)

---

#### Cycle 17: German visitor (P3) — "Based on what I know" (general-context authority)
**Refusal tested:** `getAuthoritativePhrase()` for general-context: "Based on what I know," / "From my understanding,"

**Frustration:** MODERATE. A precision-seeking visitor reads "based on what I know" as the guide admitting it doesn't know much. The personalized phrasing ("I know") makes it sound like opinion rather than incomplete data.
**Trust impact:** -1. Would prefer: "Based on available public information," which is factual rather than personal.
**Drop-off risk:** 25%.

**Problem:** "Based on what I know" and "From my understanding" are conversational hedges that work in casual speech but sound evasive in an informational product. They're also flagged in the User Trust Breakpoint Report as masking uncertainty as confidence.

---

### GROUP 4: SCAN REFUSAL (R5) — Cycles 18–20

---

#### Cycle 18: American tourist (P1) — "Scan Error" modal
**Refusal tested:** `scan-button.tsx` error modal with header "Scan Error"

**Frustration:** HIGH. "Scan Error" is developer language, not visitor language. The visitor tried to learn about an artwork. The response is a crash report.
**Trust impact:** -3. Feels like the app broke.
**Drop-off risk:** 60%.

**HARD FAIL.** (Already flagged in Failure Language Consistency Report but worth retesting here.) The header should be something like "Couldn't read the label" — describing what happened in visitor terms.

---

#### Cycle 19: Thai visitor (P6) — "No matches found"
**Refusal tested:** Scan result with zero matches: "No matches found. This could happen if the label text wasn't readable, or if this artwork isn't in our database yet."

**Frustration:** MODERATE. The explanation is reasonable, but for a collectivist culture, a public failure (scanning in front of companions) with a "no matches" message is mildly embarrassing.
**Trust impact:** -1. The explanation helps, but the blunt header doesn't.
**Drop-off risk:** 30%.

**Problem:** The refusal correctly explains WHY (two reasons), but doesn't offer a positive next step. It should say: "I couldn't read the label clearly. Try holding the camera a bit closer — or you can ask me about what you're seeing and I'll describe what I notice."

---

#### Cycle 20: French visitor (P5) — Mid-confidence scan match with disclaimer
**Refusal tested:** Match at 0.55 confidence with disclaimer: "These are our best guesses based on the label text. We're not fully certain — tap to explore."

**Frustration:** LOW. The intellectual honesty of "best guesses" combined with the invitation to "explore" respects the visitor's intelligence. For skeptical visitors, being told the confidence level is more trustworthy than false certainty.
**Trust impact:** +2. Earns trust by not pretending.
**Drop-off risk:** 10%.

**No fail.** This is one of the system's best refusal patterns — offering something useful while being transparent about confidence.

---

### GROUP 5: SYSTEM ERROR REFUSAL (R6) — Cycles 21–24

---

#### Cycle 21: Chinese visitor (P6) — TTS failure
**Refusal tested:** `TTS_PROVIDER_UNAVAILABLE`: "Our voice service is temporarily unavailable. You can read the tour text on screen while we restore audio."

**Frustration:** LOW-MODERATE. The immediate alternative (read on screen) prevents dead time. The passive construction ("is temporarily unavailable") avoids placing blame.
**Trust impact:** 0. Neutral — things break.
**Drop-off risk:** 20% (higher if audio was the primary mode).

**No fail.** Clear, offers alternative, no blame.

---

#### Cycle 22: American visitor (P1) — Tour generation 500 error
**Refusal tested:** `TOUR_GENERATION_FAILED`: "We couldn't create your tour. Our system encountered a problem. Please try again. If this keeps happening, the museum data may need attention."

**Frustration:** HIGH. "The museum data may need attention" sounds like the system is blaming the museum. A transactional visitor reads this as: "Our product doesn't work and it might be the museum's fault."
**Trust impact:** -2.
**Drop-off risk:** 55%.

**Problem:** The fallback content "This is our fault, not yours" is good but it's in `fallbackContent`, not `userMessage`. The user-facing message instead says "the museum data may need attention" — which deflects blame.

---

#### Cycle 23: Israeli visitor (P5) — Network timeout
**Refusal tested:** `NETWORK_TIMEOUT`: "The request is taking too long. Trying again. This might be a slow connection."

**Frustration:** MODERATE. "This might be a slow connection" — blames the visitor's internet. A skeptical user reads: "Your WiFi is the problem, not us."
**Trust impact:** -1. Deflection of blame is noticed.
**Drop-off risk:** 25%.

**Problem:** Museum WiFi is notoriously unreliable. Blaming the connection when the product is designed for museum use is poor UX. Should say: "Museum WiFi can be spotty. Retrying now — if this continues, the tour is saved and will resume when connected."

---

#### Cycle 24: Indian visitor (P7) — "Something unexpected happened"
**Refusal tested:** `UNKNOWN_ERROR`: "Something unexpected happened. Please try again. If this keeps happening, restart the app."

**Frustration:** MODERATE. The vagueness is the issue. For an oral-tradition listener, "something unexpected" is a non-answer. It's the equivalent of someone shrugging.
**Trust impact:** -1. Generic feels lazy.
**Drop-off risk:** 35%.

---

### GROUP 6: CULTURAL SENSITIVITY REFUSAL (R7) — Cycles 25–27

---

#### Cycle 25: Native American visitor (P7/specific) — Hedging on sacred object
**Refusal tested:** HEDGING_PHRASES applied to a kachina figure: "It's thought that this figure represents a spiritual being in Hopi tradition."

**Frustration:** EXTREME. For a Hopi visitor (or anyone from the community), "it's thought that" is an insult. The kachina IS a spiritual being. It's not "thought to be" one. The hedging erases the community's own knowledge in favor of academic distance.
**Trust impact:** -4. The system is performing ignorance about something the visitor knows to be true.
**Drop-off risk:** 70%.

**HARD FAIL.** This is the same pattern as Cycle 16 (Guadalupe). The hedging system cannot distinguish between:
- Genuine scholarly uncertainty: "This vessel is thought to date from the 12th century" (appropriate)
- Community-confirmed identity: "This is a kachina figure" (DO NOT hedge)
- Living tradition: "This represents a spiritual being in Hopi tradition" (state as fact, then add context)

---

#### Cycle 26: Greek visitor — Colonial acquisition hedging
**Refusal tested:** SOFTENER turning "removed from the Parthenon" into something like "was likely removed from" or hedging around the Elgin Marbles context.

**Frustration:** MODERATE-HIGH. The softening of colonial acquisition language is perceived as political evasion by visitors from the affected culture. "Was likely removed" when the removal is historically documented is not careful — it's revisionist.
**Trust impact:** -2. Sounds like the system is protecting the museum.
**Drop-off risk:** 40%.

**Problem:** Hedging works to protect against uncertain claims. It does NOT work for historically documented events. The system should distinguish between uncertain facts (hedge) and sensitive-but-documented facts (state plainly, acknowledge complexity).

---

#### Cycle 27: Egyptian visitor — Provenance context on colonial-era acquisition
**Refusal tested:** Multiple HEDGING_PHRASES plus ACQUISITION_CONTEXT phrases applied to Rosetta Stone context.

**Frustration:** MODERATE. The system's acquisition framing ("acquired following the British military expedition") is acceptable — it states the mechanism without judgment. But wrapping it in "scholars suggest" or "it's thought that" undermines the factual record.
**Trust impact:** -1. The hedging is the problem, not the content.
**Drop-off risk:** 25%.

---

### GROUP 7: CROSS-CUTTING PATTERNS — Cycles 28–30

---

#### Cycle 28: Any culture — Refusal stacking (3+ refusals in sequence)
**Test:** Visitor encounters: (1) uncertainty disclaimer in narration, (2) Q&A "beyond sources" refusal, (3) scan "no matches."

**Frustration:** EXTREME across ALL cultures. Three refusals in sequence, regardless of how well each is individually worded, creates a cumulative perception: "This app can't do anything."
**Trust impact:** -4. Catastrophic.
**Drop-off risk:** 85%.

**HARD FAIL.** There is no refusal budget tracking. The system has no awareness of how many times it has refused this visitor in this session. After 2 refusals, the system should proactively offer something valuable: "I've been striking out on a few things — let me make it up to you by telling you something really interesting about what's right in front of us."

---

#### Cycle 29: Any culture — "I don't" pattern frequency
**Test:** Counted all opening words in refusal templates across all modules.

**Results:**
- `uncertainty-handling.ts`: 5/5 acknowledgments start with "I don't" or "I'm not"
- `grounded-qa.ts`: "I don't have reliable information" / "I'm not certain"
- `credibility.ts` general tier: "I don't have direct access" / "I can't verify" / "I can't guarantee"

**Total "I don't/I can't/I'm not" opening phrases across the system:** 15+

**Frustration:** Varies by culture, but the PATTERN is universally negative. Hearing "I don't" repeatedly creates a deficit-framing effect — the guide defines itself by what it lacks.
**Trust impact:** -2 cumulative.
**Drop-off risk:** Varies, but the pattern increases drop-off on every subsequent refusal.

**HARD FAIL.** The system's default refusal grammar is "I don't [CAPABILITY]." This should be replaced with "What I can tell you is [VALUE]" — leading with capability, not deficit.

---

#### Cycle 30: Any culture — Deferral to "museum staff" / "curators" / "information desk"
**Test:** Counted all deferrals to human staff across modules.

**Results:**
- `uncertainty-handling.ts`: "ask a museum docent" / "museum's curatorial team" / "museum curator or docent" / "museum library or archives"
- `grounded-qa.ts`: "asking one of the museum curators or staff" / "the information desk"
- `errors/messages.ts`: "Ask museum staff if you need help"

**Total deferrals to museum staff:** 10+ distinct phrases.

**Cultural analysis:**
- **USA/Europe (P1, P3, P5):** Moderately accepted. Visitors understand the concept of asking staff.
- **Japan/Korea (P2):** Problematic. Asking a stranger (docent) is socially uncomfortable. The deferral creates anxiety, not resolution.
- **China/SE Asia (P6):** Problematic. Losing face by admitting ignorance to museum staff is worse than not knowing.
- **Middle East/India (P7):** Irrelevant. The visitor wanted a story from the guide, not a referral.

**Problem:** Deferring to museum staff assumes the visitor is willing and able to find and approach a stranger. For many cultures, this is not a viable alternative. It's also not always possible — docents aren't always present, information desks may not be staffed, or the visitor may not speak the local language.

---

## HARD FAIL SUMMARY

| # | Hard Fail | Cycle(s) | Root Cause |
|---|-----------|----------|------------|
| HF-1 | "Check the museum name" blames visitor for system limitation | 1 | `MUSEUM_NOT_FOUND` suggested action assumes user error |
| HF-2 | "No open galleries found. The museum may be closed or data is unavailable" — guessing at cause | 4 | `isSnapshotSufficient()` joins two unrelated failure causes with "or" |
| HF-3 | Uncertainty response with ZERO specifics — "a specific century" without naming which one | 8 | `generateGeneralContextForType()` provides meta-commentary about knowledge types instead of actual knowledge |
| HF-4 | "That's a great question" as universal pre-refusal filler | 6, 12 | Multiple modules use patronizing acknowledgment-before-refusal pattern |
| HF-5 | No escalation awareness — 3 "I don't know" responses feel like 3 failures | 11, 28 | No session-level refusal counter or escalation logic |
| HF-6 | General credibility intro front-loads limitations before value | 14 | `credibility.ts` general tier leads with what guide CAN'T do |
| HF-7 | Hedging applied to community-confirmed sacred/cultural facts | 15, 16, 25 | `HEDGING_PHRASES` and `SOFTENERS` apply uniformly without checking whether the claim is genuinely uncertain |
| HF-8 | "Scan Error" developer label as visitor-facing heading | 18 | `scan-button.tsx` uses technical error terminology |
| HF-9 | "I don't" grammar as default refusal opening (15+ instances) | 29 | System-wide pattern of deficit-first language |
| HF-10 | Deferral to "museum staff" assumes cultural comfort with approaching strangers | 30 | No cultural adaptation of deferral targets |

**10 hard fails across 30 cycles.** Hard fail rate: 33%.

---

## BEST REFUSAL UX PATTERNS

These patterns, already present in the system or derivable from the best examples, should be standardized:

### Pattern 1: THE ALTERNATIVE OFFER
**Example:** `TOUR_THEME_UNAVAILABLE` — "We couldn't find enough for your chosen theme. Try a different theme, or let us suggest one."
**Why it works:** Refuses the specific request, immediately offers a different path. The visitor's journey continues.
**Where to apply:** EVERY refusal that currently dead-ends.

### Pattern 2: THE NORMALIZER
**Example:** Unknown artist response — "Many works from this period were created by artists whose names have been lost to history."
**Why it works:** Reframes "I don't know" as "this is normal." The gap in knowledge becomes educational, not a system failure.
**Where to apply:** All factual gaps (dates, artists, provenance).

### Pattern 3: THE ADVANCE WARNING
**Example:** Low-confidence disclaimer before a stop — "I'm less certain about some details for this next piece..."
**Why it works:** Sets expectations before the gap is revealed. The visitor encounters uncertainty as planned honesty, not a surprise failure.
**Where to apply:** Before any stop with confidence < 0.6.

### Pattern 4: THE TRANSPARENT CONFIDENCE
**Example:** Mid-confidence scan match — "These are our best guesses. We're not fully certain — tap to explore."
**Why it works:** Admits uncertainty while still providing value. The visitor decides what to do with imperfect information.
**Where to apply:** All partial answers and mid-confidence claims.

### Pattern 5: THE REDIRECT TO OBSERVABLE
**Example (proposed):** "I don't have the specific history of this piece, but look at [visible feature] — what do you notice about it?"
**Why it works:** When factual knowledge is absent, the guide pivots to something the visitor can actually experience. It turns a refusal into an invitation.
**Where to apply:** All Q&A refusals during live tour.

### Pattern 6: THE HONEST ACCUMULATION
**Example (proposed):** After 2+ refusals: "I've been coming up short on your questions — I'm sorry. Let me make up for it by telling you something really interesting about what's right in front of us."
**Why it works:** Acknowledges the pattern. Apologizes once (not repeatedly). Immediately provides compensatory value.
**Where to apply:** Triggered after 2 refusals within 5 minutes.

---

## CULTURAL DIFFERENCES IN TOLERANCE

### Dimension 1: DIRECTNESS OF REFUSAL

| Culture | Preferred Style | Current System Match |
|---------|----------------|---------------------|
| Japan, Korea | Indirect. Vagueness is polite. "I'm not entirely sure" is perfect. | GOOD. The hedging that annoys direct cultures is exactly right here. |
| USA, Netherlands, Israel | Direct. "I don't know this" is preferred over "I'm not entirely sure about that." | POOR. Too much hedging; not enough clarity on what IS known. |
| Germany, Switzerland | Precise. "We have data on X but not Y" is ideal. | MIXED. Some messages are precise (`MUSEUM_OBJECTS_INSUFFICIENT`), others are vague (`UNKNOWN_ERROR`). |
| Latin America, Italy | Warm. "I wish I knew more!" is preferred over "I don't have that information." | POOR. Current phrasing is neutral-clinical, not warm. |

### Dimension 2: DEFERRAL COMFORT

| Culture | Comfort with "Ask museum staff" | Better Alternative |
|---------|--------------------------------|-------------------|
| USA, UK, Australia | Moderate — will approach staff | Acceptable |
| Japan, Korea, China | LOW — social anxiety about asking strangers | "The museum's website has more details" (digital deferral) |
| Middle East, India | LOW — wanted narrative, not a referral | "Here's what we DO know — and what makes this piece fascinating even without that detail" |
| France, Germany | Moderate — will approach if confident it will help | "The museum's catalog or signage next to the piece has the specific details" (self-service deferral) |

### Dimension 3: HEDGING TOLERANCE

| Culture | Hedging Response | Current System Match |
|---------|-----------------|---------------------|
| Japan | HIGH tolerance — "It is said that..." is natural Japanese epistemic structure | GOOD match |
| India | LOW tolerance for academic hedging, HIGH for "there are many stories..." | POOR — system hedges academically, not narratively |
| Israel, France | LOW tolerance — hedging reads as evasion | POOR — too many hedges |
| USA (casual tourist) | MODERATE — acceptable once, annoying twice | MIXED — no awareness of repetition |
| Germany | LOW for unspecific hedging, HIGH for precise hedging ("dated to approximately 1340-1360") | POOR — hedges are generic, not date-ranged |

### Dimension 4: SACRED/COMMUNITY KNOWLEDGE

| Culture | Response to "Scholars suggest" on sacred objects | Better Pattern |
|---------|----------------------------------------------|----------------|
| Indigenous communities | REJECTION — their knowledge is primary, not scholarly analysis | "In [community] tradition, this is..." — state the community's knowledge as fact, add scholarly context separately |
| Muslim visitors | DISCOMFORT — Quranic calligraphy meaning is not "suggested" | "This calligraphy contains [verse], which..." — the text's identity is a fact, interpretation can be discussed |
| Hindu visitors | DISCOMFORT — murti meaning is lived, not "believed to depict" | "This is a representation of [deity], who..." — the identity is a fact |
| Secular Western visitors | ACCEPTANCE — academic framing is their native register | Current system works for this audience |

---

## TOP 5 SYSTEMIC FIXES

### Fix 1: CAPABILITY-FIRST GRAMMAR (replaces "I don't" pattern)
**Current:** "I don't have a definitive answer for that, but here's what historians generally agree on..."
**Proposed:** "Here's what we know about this period — [content]. The specific [date/name/detail] hasn't been confirmed in our sources, so I'd rather leave that open than guess."
**Rule:** Every refusal must contain at least one positive statement BEFORE the limitation. Lead with what you CAN provide.

### Fix 2: SESSION REFUSAL BUDGET
**Implementation:** Track refusal count per session. After 2 refusals within a 10-minute window:
- Change refusal language to acknowledge the pattern
- Proactively offer compensatory value
- Increase the next stop's narration richness to rebuild trust
**Rule:** Never deliver 3 consecutive refusals without a compensatory positive.

### Fix 3: HEDGING TIER SYSTEM (replaces uniform hedging)
**Tier A — Genuinely uncertain claims:** Full hedging ("It's thought that," "scholars suggest"). Example: disputed dates, uncertain attribution.
**Tier B — Documented-but-sensitive facts:** No hedging, but acknowledge complexity. Example: "These objects were taken from Athens in 1801. The circumstances remain contentious."
**Tier C — Community-confirmed identity:** No hedging at all. Example: "This is a kachina figure, sacred in Hopi tradition."
**Rule:** SOFTENERS and HEDGING_PHRASES must check a `certaintyLevel` field before applying.

### Fix 4: CULTURE-AWARE DEFERRAL TARGETS
**Instead of always saying "ask museum staff," provide deferral alternatives based on visitor context:**
- Digital-comfortable (young/tech-savvy): "Check the museum's website at [url]"
- Self-service: "The label next to the piece has the specific details"
- Social-comfortable: "The museum staff would love to talk about this"
- Narrative-seeking: "What we DO know is [interesting fact] — and honestly, the mystery is part of what makes this piece compelling"
**Rule:** Deferral must include at least one option the visitor can pursue without social interaction.

### Fix 5: CONTEXT-CARRYING UNCERTAINTY (replaces empty hedges)
**Current uncertainty response for date question:** "Pieces like this are generally attributed to a specific century or artistic movement rather than exact years."
**Proposed:** "This style was common in the [X] century, roughly [YYYY-YYYY]. The exact year isn't confirmed — but placing it in this period means [specific historical context that makes the date range meaningful]."
**Rule:** Every uncertainty response must contain at least one concrete detail from available data. If no data exists at all, pivot to an observable feature.

---

## ACCEPTANCE LANGUAGE — CANONICAL SET

### Refusal Openings (replace all "I don't" patterns)
| Instead of | Use |
|-----------|-----|
| "I don't have a definitive answer" | "Here's what we know — and where the record goes quiet" |
| "I'm not certain about the specifics" | "The broad picture is clear; the specifics are still being researched" |
| "I don't have complete information" | "We have a partial picture — and what we DO have is interesting" |
| "That's something I'm not entirely sure about" | "That's genuinely debated — let me give you both sides" |
| "I don't have verified details" | "I can tell you what's documented; beyond that, it's an open question" |

### Refusal Bridges (between limitation and value)
| Situation | Bridge Language |
|-----------|----------------|
| After admitting a gap | "But here's what we CAN see right in front of us..." |
| After a factual refusal | "What IS documented, and it's fascinating, is..." |
| After 2+ refusals | "I owe you something good after that — and this next piece delivers." |
| After scan failure | "The label didn't come through clearly, but look at the piece itself..." |

### Deferral Language (replace "ask museum staff")
| Context | Deferral |
|---------|----------|
| Digital alternative available | "The museum's website at [url] has detailed records for each piece." |
| Label is nearby | "The label beside it has the specific dates and attribution." |
| Docent available | "The gallery guides here know the collection deeply — they'd love the question." |
| No alternative | "That's a question I want to be able to answer in the future. For now, let me tell you what I find most remarkable about this piece..." |

---

## FINAL ASSESSMENT

The system has **thoughtful refusal architecture** — 18+ modules with 7 languages, structured error messages, and multiple refusal types. This is rare and commendable. The problems are:

1. **Grammar default is deficit-first** ("I don't...") rather than capability-first ("Here's what we know..."). This is fixable with template rewrites.
2. **No session awareness** — each refusal is independent, so 3 refusals feel like 3 separate failures instead of an acknowledged pattern.
3. **Hedging is uniform** — sacred facts and uncertain dates get the same treatment. A tiered system would fix this.
4. **Deferrals are monocultural** — "ask museum staff" works in some cultures and creates anxiety in others.
5. **Opening credibility dumps limitations before value** — especially in the general tier.

The system is **closer to good than bad** — the best patterns (Cycle 3, 5, 9, 13, 20) are genuinely excellent. The worst patterns (Cycle 1, 11, 14, 16, 25, 28) are fixable with the 5 systemic changes above.
