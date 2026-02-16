# User Misunderstanding Simulation Report

**Agent**: User Misunderstanding Simulation Agent
**Date**: February 9, 2026
**Hard Fail**: Misunderstandings that lead to perceived dishonesty

---

## 0. Critical Pre-Simulation Finding

Before running a single cycle, a systematic gap was identified:

**The `TRUST_MANIFESTO` is dead copy.** The onboarding paragraph, artifact scan explanation, and FAQ entries defined in `copy-style.ts` are never imported by any UI component. No user has ever seen them. The single most important piece of trust communication — the one designed to reframe refusal as credibility *before* the visitor encounters it — exists only in source code.

This means:
- **No onboarding explanation** is shown when a visitor first uses the guide
- **No scan explanation** is shown when a scan fails to match
- **No FAQ** is accessible from the visit experience
- The AI disclaimer is spoken at tour start (via `formatCredibilityIntro`), but the broader trust philosophy is never communicated

Every misunderstanding in this report is amplified by this gap. A visitor who has never been told "the guide won't guess" will interpret every refusal as a bug, not a feature.

---

## 1. Current User-Facing Communication Surfaces

| Surface | What It Says | Where It Appears | Status |
|---------|-------------|-----------------|--------|
| **AI disclaimer** | "I'm an AI-assisted guide, not a museum employee..." | Spoken at tour start via `formatCredibilityIntro()` | ACTIVE — spoken only, no text |
| **Credibility intro** | "My knowledge is based on published information..." | Spoken at tour start | ACTIVE — spoken only |
| **Low-confidence disclaimer** | "I'm not fully sure about this..." | Spoken during narration when confidence < 0.6 | ACTIVE — spoken only |
| **Q&A beyond-sources response** | "That goes beyond what I have in my sources..." | Spoken during Q&A | ACTIVE — spoken only |
| **Uncertainty response** | "I don't have a definitive answer for that..." | Spoken during Q&A | ACTIVE — spoken only |
| **Error messages** | "This museum doesn't have enough verified data..." | Shown on screen | ACTIVE |
| **Coverage tier message** | "We know about X, but don't have verified data..." | Shown before tour generation | ACTIVE |
| **Data freshness label** | Timestamp of last sync | Shown at bottom of visit page (10px, 50% opacity) | ACTIVE — virtually invisible |
| **Trust manifesto onboarding** | "This guide walks you through the museum..." | NOWHERE | DEAD COPY |
| **Trust manifesto scan explanation** | "That piece isn't in the guide's database yet..." | NOWHERE | DEAD COPY |
| **Trust manifesto FAQ** | 3 entries about refusal, sources, trust | NOWHERE | DEAD COPY |
| **App Store description** | "Audio tours for museums. Personal, knowledgeable, unhurried." | App Store | ACTIVE |
| **Help button** | "I'm lost" | Visit page footer | ACTIVE — navigation only, no trust info |

**Key observation**: Almost all trust communication is spoken-only. A visitor who misses the first 30 seconds of the tour (putting in headphones, adjusting volume, looking around) will miss the entire trust framework. There is no text-based, revisitable explanation of the guide's behavior anywhere in the product.

---

## 2. The 30 Cycles

### Category A: "Why doesn't it know this?" (Knowledge Gap Complaints)

---

#### Cycle 1: Temporary Exhibition

**Complaint**: "I'm at the Impressionism Now exhibition and the guide has nothing on it. I paid for this."

**Persona**: Tourist, first-time user, at the Met. Standing in a special exhibition.

**Does the app already explain this?**
- PARTIALLY. The `curated` credibility intro mentions: "Temporary exhibitions or recent changes may not be reflected." But this is spoken once at tour start and not repeated or accessible later.
- The visit page has no indicator that a specific gallery or stop is outside the data coverage.

**Perceived dishonesty risk**: **MEDIUM**. The visitor doesn't think the guide lied — they think it's broken. But if the App Store description says "personal, knowledgeable" and the guide goes silent in an entire wing, the gap between promise and reality feels dishonest.

**Mitigation**: When the visitor navigates to or asks about content outside the curated profile, the guide should proactively say: "This is a temporary exhibition — my information covers the permanent collection. The exhibition labels and wall text will be your best guide here." This is a *proactive* disclosure, not a reactive error.

---

#### Cycle 2: Artwork Not in Curated Profile

**Complaint**: "I asked about the painting right in front of me and it said it doesn't know. How can it not know?"

**Persona**: Art-curious adult at the Louvre. Stopped in front of a lesser-known work not in the curated profile.

**Does the app already explain this?**
- PARTIALLY. The Q&A system returns a "beyond sources" response: "That goes beyond what I have in my sources." The uncertainty handler says: "I don't have a definitive answer for that."
- But: the visitor doesn't understand what "sources" means. The guide just told them about the painting 20 feet away. Why not this one?

**Perceived dishonesty risk**: **HIGH**. The visitor concludes the guide is selective without explanation. This feels like being ignored, not being helped.

**Mitigation**: When the guide can't answer about a specific artwork, explicitly name the reason: "I don't have verified information about this specific piece. My profile covers [X] key works in this museum's permanent collection — ask me about those, or the label here will have the most accurate details."

---

#### Cycle 3: Recently Acquired Piece

**Complaint**: "The museum just announced they got a Basquiat and the guide doesn't even mention it."

**Persona**: Repeat visitor, art enthusiast, follows museum social media.

**Does the app already explain this?**
- YES, partially. Credibility intro says "This profile reflects the museum's well-known permanent collection."
- NO live mechanism to flag that data is outdated for a specific item.

**Perceived dishonesty risk**: **LOW**. Art enthusiasts understand data lag. But the guide's silence on something the museum is actively promoting creates a gap.

**Mitigation**: No immediate fix needed. Long-term: museum sync frequency. Short-term: the data freshness label (currently 10px, 50% opacity) should be legible and meaningful.

---

#### Cycle 4: Non-Art Questions (Gift Shop, Café, Restrooms)

**Complaint**: "I asked where the bathroom is and it told me to ask museum staff. Seriously?"

**Persona**: Family with kids, midway through tour, practical need.

**Does the app already explain this?**
- YES. Q&A returns: "I don't have those specific details. Ask a staff member."
- But: the tone feels dismissive for a practical need. The visitor didn't ask about art theory — they asked about a bathroom.

**Perceived dishonesty risk**: **LOW**. No one thinks the guide is lying. But the refusal feels unhelpful.

**Mitigation**: For practical/logistical questions (bathroom, café, exit, hours, tickets), the guide should give a warmer redirect: "That's a great practical question — I stick to the art side of things. Museum staff at any info desk can help, or check the museum's map." Add a "Museum Info" link in the help overlay if the museum provides a map URL.

---

#### Cycle 5: Architectural Questions

**Complaint**: "I asked about the building itself — the ceiling, the staircase — and it just talked about paintings."

**Persona**: Architecture buff at the Rijksmuseum. The building IS the art.

**Does the app already explain this?**
- NO. The guide's data model is artwork-centric. Architecture, gardens, and building features are not modeled as objects (except where they appear as section descriptions in `museum-data.ts`). There is no copy explaining this limitation.

**Perceived dishonesty risk**: **MEDIUM**. When the guide enthusiastically describes the Great Hall at the Rijksmuseum (it IS in the curated profile as a section highlight) but can't answer a follow-up question about Cuypers' design philosophy, the inconsistency is confusing.

**Mitigation**: When a Q&A question is about architecture/space rather than a specific artwork, the guide should acknowledge: "I know a bit about the spaces we're walking through, but my deeper knowledge is about the works on display. For the building's story, the museum's architecture guide or info desk is your best bet."

---

#### Cycle 6: Artwork on Loan

**Complaint**: "It told me to go see Starry Night but it's on loan to Tokyo. I walked there for nothing."

**Persona**: Tourist following the tour route, arrives at empty wall.

**Does the app already explain this?**
- PARTIALLY. The `curated` credibility intro says: "I may not know about very recent exhibition changes." The `partial` coverage message says: "we can't confirm real-time exhibit availability — some works may be on loan, in restoration, or temporarily moved."
- But: these are spoken once at the start. By stop 4, the visitor has forgotten.

**Perceived dishonesty risk**: **VERY HIGH. This is a HARD FAIL candidate.** The guide told the visitor to walk to a specific location to see a specific artwork, and the artwork isn't there. The visitor was led somewhere on false pretenses. Even if the guide mentioned the caveat 15 minutes ago, the lived experience is: "It lied to me."

**Mitigation**: 
1. **Per-stop caveat for famous works**: For artworks known to travel frequently (identified by `isFamousArtwork()` in `museum-data.ts`), add a spoken micro-disclaimer: "The Night Watch should be in the Gallery of Honour — it occasionally moves for restoration, but it's almost always here."
2. **Arrival fallback**: If a visitor reports they can't find a stop, the guide should say: "If it's not where expected, it may have been temporarily moved. Check with staff or the museum app for current locations."

---

#### Cycle 7: Partial Coverage Misread as Full

**Complaint**: "The guide worked great for the first few galleries, then just... stopped having things to say. Did it break?"

**Persona**: Visitor at the Rijksmuseum (partial coverage, 7 sections curated). Has walked past the curated zones.

**Does the app already explain this?**
- PARTIALLY. The coverage message at tour start mentions "curated profile with gallery layouts and key artworks." But "curated" doesn't communicate "partial" to a non-technical user.
- The visit page has no visual indicator of which parts of the museum are covered vs. not.

**Perceived dishonesty risk**: **HIGH**. The guide felt comprehensive, then went silent. The transition from "knowledgeable" to "nothing" is jarring and feels like a crash or a lie about capability.

**Mitigation**:
1. **Tour boundary disclosure**: When the tour reaches its last stop, the guide should say: "That's the last stop in today's tour. There's more to see here — I just don't have the verified information to guide you through it yet. The museum's own labels will take you from here."
2. **Coverage map**: Even a simple text indicator — "This tour covers X of Y galleries" — would set expectations.

---

#### Cycle 8: Market Value Questions

**Complaint**: "I asked how much the painting is worth and it refused. Even Google would tell me that."

**Persona**: Casual visitor, not an art expert, genuinely curious.

**Does the app already explain this?**
- NO specific handling. The Q&A system would return a generic "beyond sources" response. There is no copy explaining why valuation questions are outside scope.

**Perceived dishonesty risk**: **LOW**. The guide didn't claim to know and then refuse — it just doesn't have the data. But the refusal feels arbitrary when the information is widely available online.

**Mitigation**: For valuation questions, the guide should say: "I focus on the art itself — the stories, techniques, and history. Market values change and aren't part of the museum's collection records. If you're curious, auction house databases are a good resource."

---

#### Cycle 9: Specific Undocumented Date

**Complaint**: "I asked when exactly this was painted and it gave me a vague century range. The label says 1889."

**Persona**: Student taking notes, needs specific details.

**Does the app already explain this?**
- YES, partially. The uncertainty system generates: "Pieces like this are generally attributed to a specific century or artistic movement rather than exact years." The general-context provenance phrases say: "Based on what I know..."
- But: the label RIGHT THERE says 1889. The guide sounds less informed than the wall.

**Perceived dishonesty risk**: **HIGH. HARD FAIL candidate.** The guide gives a vague answer when a precise answer is on the wall 3 feet away. The visitor concludes either (a) the guide doesn't actually know the museum, or (b) it's making things up and hedging.

**Mitigation**: 
1. **Defer to label explicitly**: When the guide's confidence on a specific detail (date, medium, attribution) is low but the object is in the curated profile, say: "The label should have the exact date — I don't have it in my records, and I'd rather point you there than guess."
2. **Never give a vague answer when a precise answer is physically present.** This is the single most damaging pattern: the guide sounds less competent than a wall.

---

#### Cycle 10: Asking About a Different Museum

**Complaint**: "I asked about a painting at the Uffizi while I was at the Louvre and it got confused."

**Persona**: Well-traveled art lover, comparing works across museums.

**Does the app already explain this?**
- NO. The Q&A system is scoped to the current museum/tour. Cross-museum questions are not handled with a specific response type.

**Perceived dishonesty risk**: **LOW**. The guide's scope is implicitly understood. But a graceful redirect would be better than confusion.

**Mitigation**: "I'm focused on what's in front of us at [current museum] right now. I'd love to compare, but I don't have [other museum]'s records loaded. That's a great question for a later visit though."

---

### Category B: "Why won't it answer?" (Refusal Frustration)

---

#### Cycle 11: Repeated Question, Repeated Refusal

**Complaint**: "I asked three different ways and it keeps saying the same thing. It's clearly just programmed to refuse."

**Persona**: Persistent visitor, feels stonewalled.

**Does the app already explain this?**
- NO. The Session Refusal Budget Designer (a design document for future versions) addresses this, but nothing is implemented. The current system gives the same refusal template regardless of how many times the visitor asks.

**Perceived dishonesty risk**: **MEDIUM**. Repeated identical refusals feel robotic and evasive. The visitor starts to suspect the guide COULD answer but won't.

**Mitigation**: The Session Refusal Budget system (designed, not implemented) would vary language and offer compensatory value. For v1, at minimum: after 2 refusals on the same topic, say: "I can tell you're really interested in this — I genuinely don't have that information, but [redirect to museum resource]."

---

#### Cycle 12: Opinion Question

**Complaint**: "I asked 'Is this painting good?' and it refused. I just wanted its take."

**Persona**: Teenager at a museum, genuinely asking.

**Does the app already explain this?**
- NO. Opinion questions are not specifically categorized. The Q&A system attempts to ground answers in data, and subjective questions about quality have no data to ground in.

**Perceived dishonesty risk**: **LOW**. But the missed opportunity is significant. The guide could redirect to observation rather than opinion.

**Mitigation**: For subjective/opinion questions, reframe: "I won't tell you if it's good — that's yours to decide. But here's what makes it interesting: [pivot to an observable detail from the curated profile]."

---

#### Cycle 13: "What should I see next?" (Tour Over)

**Complaint**: "The tour ended and I still have an hour. I asked what else to see and it said nothing."

**Persona**: Visitor who finished the tour but isn't done at the museum.

**Does the app already explain this?**
- NO. Post-tour engagement is not implemented. After the final stop, the guide has no mechanism for further suggestions.

**Perceived dishonesty risk**: **LOW**. Not a dishonesty issue, but a significant satisfaction issue.

**Mitigation**: After the final stop: "That's the end of our planned tour. If you still have time, [museum name]'s info desk can suggest what else to explore — or just wander. Some of the best discoveries happen without a guide."

---

#### Cycle 14: Artist Personal Life / Controversies

**Complaint**: "I asked about Picasso's treatment of women and the guide changed the subject. That's cowardly."

**Persona**: Informed adult, wants honest engagement with art's context.

**Does the app already explain this?**
- PARTIALLY. The Controversial Q&A Framework (designed, not implemented) addresses this category. Currently, the guide would attempt a grounded answer if biographical data exists, or return a beyond-sources response.

**Perceived dishonesty risk**: **HIGH. HARD FAIL candidate.** If the guide talks glowingly about an artist and then refuses to engage with documented problematic behavior, the visitor perceives the guide as dishonest by omission. "It'll tell me the nice parts but not the uncomfortable ones" is a form of perceived dishonesty.

**Mitigation**: The guide should acknowledge without taking a position: "That's a well-documented part of Picasso's life, and it shapes how many people experience his work today. The museum's interpretation panels may address it directly — and it's a question worth sitting with as you look at what's in front of you."

---

#### Cycle 15: Abstract Art Interpretation

**Complaint**: "I asked what the Rothko means and it basically said 'we don't know.' The museum label has a whole paragraph about it."

**Persona**: Curious visitor in front of a Rothko, looking for help understanding.

**Does the app already explain this?**
- PARTIALLY. The uncertainty system handles meaning questions: "The interpretation of art is often subjective, and different scholars have varying views." But this is a generic response that doesn't engage with the specific work.

**Perceived dishonesty risk**: **MEDIUM**. The guide sounds less helpful than the wall label. Again: losing to the wall is the worst outcome.

**Mitigation**: For interpretation questions, the guide should offer what it CAN say: "Rothko resisted explaining his work — he wanted you to stand close and let it wash over you. The color fields are meant to evoke emotion, not depict anything. What do you feel?" This is grounded (Rothko's documented position) without fabricating meaning.

---

#### Cycle 16: Comparison Questions

**Complaint**: "I asked how this compares to the one in the next room and it said it doesn't have information on related pieces."

**Persona**: Repeat museum-goer, building connections between works.

**Does the app already explain this?**
- PARTIALLY. The grounded-qa system returns: "For specific comparisons with other works, I'd need information about related pieces that I don't have readily available." This is honest but unhelpful.

**Perceived dishonesty risk**: **MEDIUM**. Both works may be in the curated profile. The guide knows about each individually but can't synthesize. The visitor reasonably expects a guide who knows the museum to be able to connect works.

**Mitigation**: If both works are in the curated profile, attempt a basic comparison using available metadata (same artist, same period, same medium, same section). Even: "They're both from the same decade but notice how different the approach is — one is [detail], the other [detail]" adds value.

---

#### Cycle 17: Colonial Context Question

**Complaint**: "I asked how the Benin Bronzes ended up in the British Museum and it deflected."

**Persona**: Socially conscious visitor, wants honest engagement.

**Does the app already explain this?**
- PARTIALLY. The cultural sensitivity system has `ACQUISITION_CONTEXT` phrases: "This piece has a complex history of ownership. Its journey to this museum reflects broader patterns of colonial-era collecting." These are built into narration for flagged objects, but may not surface for Q&A questions.

**Perceived dishonesty risk**: **VERY HIGH. HARD FAIL.** Refusing to engage with documented colonial history while simultaneously presenting the objects feels like institutional complicity. The visitor perceives the guide as protecting the museum rather than being honest.

**Mitigation**: For acquisition/provenance questions about contested objects, the guide MUST engage: "The Benin Bronzes were taken during the British military expedition to Benin City in 1897. That history is documented and debated — the museum acknowledges it, and many Benin Bronzes have been or are being returned. For the museum's current position, their labels and online resources are the authoritative source."

---

#### Cycle 18: Answerable Question, Missing Data

**Complaint**: "I asked who painted this and it didn't know. But the artist's name is literally on the painting."

**Persona**: Any visitor. The artist signed the work.

**Does the app already explain this?**
- NO. This is the most damaging form of refusal: the guide doesn't have information that is physically visible to the visitor.

**Perceived dishonesty risk**: **VERY HIGH. HARD FAIL.** The visitor can read the signature. The guide cannot. The guide appears either blind or dishonest.

**Mitigation**:
1. If the curated profile for a stop includes the artist name, it MUST be in the Q&A-accessible data.
2. If the visitor asks about a work NOT in the profile, the guide should say: "I don't have this specific piece in my records. If the artist signed it, the signature on the work itself is more reliable than anything I could guess."
3. **Never refuse to identify what the visitor can already see.** When in doubt, defer to what's physically present rather than giving a generic refusal.

---

#### Cycle 19: Practical Questions (Hours, Tickets)

**Complaint**: "I asked what time the museum closes and it told me to check the website."

**Persona**: Visitor trying to plan their remaining time.

**Does the app already explain this?**
- YES. The Q&A system returns: "I don't have detailed museum information right now. Check the official website."

**Perceived dishonesty risk**: **LOW**. But the redirect to "the website" while the visitor is mid-tour with headphones in is not helpful.

**Mitigation**: For timing questions: "I don't have today's hours in my records — they can change for holidays or special events. The info desk or entrance signage will have the current schedule." More respectful of the visitor's physical context.

---

#### Cycle 20: Open-Ended "Tell Me Everything"

**Complaint**: "I said 'tell me everything about this painting' and it gave me one paragraph. Google gives me ten pages."

**Persona**: Deep-dive visitor who wants exhaustive information.

**Does the app already explain this?**
- PARTIALLY. The guide has `shortSpoken`, `arrivalSpoken`, `lookAtSpoken`, `contextSpoken`, and optional `deeperSpoken` content. But the Q&A system cannot generate arbitrary-length responses.

**Perceived dishonesty risk**: **LOW**. The visitor isn't thinking "dishonest" — they're thinking "shallow."

**Mitigation**: After delivering available content: "That's what I have from the verified records. For a deeper dive, the museum's online collection page for this piece often has scholarly essays, conservation reports, and high-resolution images."

---

### Category C: "It's wrong — the museum says otherwise" (Contradiction Complaints)

---

#### Cycle 21: Different Date Than Label

**Complaint**: "The guide said 'early 19th century' but the label says 1823. Why is it wrong?"

**Persona**: Detail-oriented visitor cross-checking the guide.

**Does the app already explain this?**
- PARTIALLY. The credibility intro mentions data sources. The FAQ says "If the guide and the label disagree, trust the label."
- But: the FAQ is dead copy (never displayed). The visitor has no access to this guidance.

**Perceived dishonesty risk**: **HIGH. HARD FAIL.** A factual discrepancy between the guide and the museum label, with no visible explanation, reads as either incompetence or fabrication.

**Mitigation**:
1. **Wire the FAQ into the UI.** "If the guide and the label disagree, trust the label" MUST be accessible during the visit.
2. For curated-tier data, when the guide gives a date range rather than a specific date, say: "This is from around the early 19th century — the label will have the exact date."
3. Never present a vague answer as a definitive answer. Vagueness must be framed as vagueness.

---

#### Cycle 22: Reorganized Galleries

**Complaint**: "The guide says I'm in 'Gallery 7 — Dutch Masters' but the museum renamed it 'Room 2.3 — The Republic.'"

**Persona**: Visitor following tour navigation.

**Does the app already explain this?**
- PARTIALLY. The curated-tier credibility intro says profile reflects "well-known permanent collection" and may not reflect recent changes. Data freshness label exists but is nearly invisible.
- But: when the guide's gallery names don't match the museum's current signage, the visitor is lost. Navigation fails.

**Perceived dishonesty risk**: **MEDIUM**. The visitor doesn't think the guide is lying — they think it's outdated. But outdated navigation in a physical space has real consequences (wasted time, frustration).

**Mitigation**: 
1. The data freshness label (currently 10px, 50% opacity) needs to be legible. Change to at least 12px, 70% opacity.
2. Navigation instructions should include landmarks, not just room numbers: "Head toward the large hall with the tall windows" rather than "Go to Gallery 7."

---

#### Cycle 23: Artwork Moved to Different Gallery

**Complaint**: "It told me the Vermeer is in Room 12 but it's been moved to the new wing."

**Persona**: Tourist following tour route.

**Does the app already explain this?**
- PARTIALLY. Same caveats as Cycle 6 and 22.

**Perceived dishonesty risk**: **HIGH**. The guide gave specific location information that is wrong. Specificity + error = perceived dishonesty.

**Mitigation**: For location-sensitive guidance on curated-tier museums: "The Girl with a Pearl Earring is typically in the Vermeer room — if the gallery's been rearranged recently, ask staff or check the museum's app for current locations."

---

#### Cycle 24: Different Title on Label

**Complaint**: "The guide calls it 'Woman with a Water Jug' but the label says 'Young Woman with a Water Pitcher.' Is it even talking about the right painting?"

**Persona**: Careful visitor, starting to doubt the guide's accuracy.

**Does the app already explain this?**
- NO. There is no copy addressing title variations. Art titles frequently differ across sources (original language, scholarly convention, museum preference).

**Perceived dishonesty risk**: **HIGH. HARD FAIL candidate.** Title mismatch makes the visitor question whether the guide is talking about the right artwork at all. If they can't trust the title, they can't trust anything.

**Mitigation**:
1. Curated profiles should use the museum's own title as primary, with common alternatives noted.
2. When a title has known variations, mention it: "Often called 'Woman with a Water Jug' — the museum titles it slightly differently."
3. Include the museum's catalog number or gallery location as a secondary identifier.

---

#### Cycle 25: "This Gallery Contains..." But Works Are on Loan

**Complaint**: "The guide said 'this gallery features works by Monet, Renoir, and Degas' but there's no Degas here today."

**Persona**: Visitor who trusted the guide's gallery overview.

**Does the app already explain this?**
- PARTIALLY. The curated-tier caveat about not confirming real-time availability exists, but is only spoken once.

**Perceived dishonesty risk**: **MEDIUM**. Gallery overview claims that don't match reality feel like marketing copy rather than honest guidance.

**Mitigation**: Qualify gallery overviews: "This gallery typically features Impressionist works — you'll likely see Monet, Renoir, and Degas, though the exact selection can change."

---

#### Cycle 26: Medium/Technique Discrepancy

**Complaint**: "The guide said 'oil on canvas' but the label says 'oil on panel.' That's a basic fact."

**Persona**: Art student or informed visitor.

**Does the app already explain this?**
- NO. There is no mechanism to flag when the guide's metadata might differ from the museum's current labeling.

**Perceived dishonesty risk**: **VERY HIGH. HARD FAIL.** A medium mismatch is a basic factual error. It's not a matter of interpretation — oil on canvas vs. oil on panel is a physical fact. Getting it wrong destroys credibility for everything else the guide says.

**Mitigation**:
1. For curated-tier data, when the guide presents physical details (medium, dimensions, date), explicitly source it: "According to published records, this is oil on canvas — the museum's label is the definitive source for this kind of detail."
2. Data quality audit: medium/technique fields in curated profiles should be verified against museum catalogs.
3. If the guide is unsure about physical details, omit them rather than risk error.

---

#### Cycle 27: Attribution Discrepancy

**Complaint**: "The guide attributes this to Rembrandt but the museum says 'Workshop of Rembrandt.' Those are very different things."

**Persona**: Knowledgeable visitor. Attribution is a sensitive scholarly issue.

**Does the app already explain this?**
- NO. Attribution language is not specifically handled. The curated profile may have a different attribution level than the museum's current scholarship.

**Perceived dishonesty risk**: **VERY HIGH. HARD FAIL.** Upgrading "Workshop of Rembrandt" to "Rembrandt" is factual inflation. It's the exact kind of error that makes art historians dismiss the guide entirely, and that museum partners would consider a serious misrepresentation.

**Mitigation**:
1. **Attribution must be precise.** "Rembrandt" vs. "Workshop of Rembrandt" vs. "Attributed to Rembrandt" vs. "Follower of Rembrandt" are not interchangeable.
2. Curated profiles should include attribution qualifiers exactly as the museum uses them.
3. When the guide presents an attribution, source it: "The museum attributes this to the workshop of Rembrandt" — not "This is by Rembrandt."

---

#### Cycle 28: Wrong Walking Directions

**Complaint**: "It told me to go left and there's a wall there."

**Persona**: Visitor following audio directions in real-time.

**Does the app already explain this?**
- NO. The walking directions in `museum-data.ts` are static and may not reflect temporary barriers, construction, or changed layouts.

**Perceived dishonesty risk**: **MEDIUM**. Navigation errors feel more like incompetence than dishonesty, but they erode trust in everything else the guide says.

**Mitigation**: Walking directions should be approximate and include landmarks: "Head toward the tall windows on the far side — you should see the entrance to the next gallery" rather than precise directional commands that can fail.

---

#### Cycle 29: "Don't Miss X" But X Is Removed

**Complaint**: "The guide built up this big anticipation for a masterpiece and it's not there. I feel tricked."

**Persona**: Visitor who experienced the narrative arc, with masterpiece foreshadowing and anticipation mechanics, culminating in an empty wall or a different work.

**Does the app already explain this?**
- NO. The masterpiece foreshadowing system (`masterpieceForeshadow`, `masterpieceAnticipation` in the tour planner) creates emotional investment in seeing a specific work. If that work is absent, the betrayal is proportional to the buildup.

**Perceived dishonesty risk**: **VERY HIGH. HARD FAIL.** The guide deliberately built anticipation for something that doesn't exist in the space. Even if the guide had a caveat 20 minutes ago, the emotional journey of "you're about to see something incredible... it's not there" is devastating to trust.

**Mitigation**:
1. **Masterpiece stops need arrival confirmation.** At minimum, a spoken note: "The Night Watch should be just ahead — if it's been temporarily moved, ask staff."
2. For curated-tier museums, famous works used as narrative climax should carry a "typically here" qualifier rather than a definitive "you're about to see."
3. The narrative arc should be robust to a missing climax piece — the reflection phase should still work even if the visitor needs to imagine the piece rather than stand before it.

---

#### Cycle 30: Guide Cites Consensus, Museum Takes Specific Position

**Complaint**: "The guide said 'scholars debate whether this is a self-portrait' but the museum label clearly says it IS a self-portrait. The museum has decided. Why is the guide still hedging?"

**Persona**: Visitor who reads labels carefully and notices the discrepancy.

**Does the app already explain this?**
- NO. The guide's hedging language (from the uncertainty system) uses scholarly consensus framing, which can conflict with a museum's own definitive position.

**Perceived dishonesty risk**: **HIGH**. The guide sounds less certain than the institution whose collection it's describing. This is the inverse of overclaiming — it's under-claiming in a way that makes the guide seem uninformed or out of date. The visitor thinks: "The museum figured this out. Why hasn't the guide caught up?"

**Mitigation**:
1. When the curated profile contains a definitive attribution or identification (marked as museum-verified), the guide should present it definitively: "The museum identifies this as a self-portrait."
2. Reserve hedging language for genuinely uncertain claims (general-context provenance, low confidence scores).
3. **Over-hedging verified information is a trust error.** Uncertainty language on certain facts makes ALL the guide's statements feel unreliable.

---

## 3. Hard Fail Analysis

### Misunderstandings That Lead to Perceived Dishonesty

| # | Cycle | Complaint Summary | Perceived Dishonesty Type | Severity |
|---|-------|------------------|--------------------------|----------|
| 1 | **6** | Guide directs to artwork that's on loan | **Sent me somewhere on false pretenses** | CRITICAL |
| 2 | **29** | Built narrative anticipation for absent masterpiece | **Emotionally manipulated, then betrayed** | CRITICAL |
| 3 | **27** | Attribution inflation (Workshop → Artist) | **Stated a factual falsehood** | CRITICAL |
| 4 | **26** | Medium discrepancy (canvas vs. panel) | **Got a basic fact wrong** | CRITICAL |
| 5 | **18** | Can't identify artist whose name is on the painting | **Knows less than my eyes do** | HIGH |
| 6 | **9** | Gives vague date, label has exact date | **Less competent than the wall** | HIGH |
| 7 | **21** | Different date than label | **Factual conflict with authoritative source** | HIGH |
| 8 | **24** | Different title than label | **Is it even the right artwork?** | HIGH |
| 9 | **17** | Refuses colonial context question | **Protecting the museum, not being honest** | HIGH |
| 10 | **14** | Refuses to discuss artist controversies | **Tells nice parts but not uncomfortable ones** | HIGH |
| 11 | **30** | Over-hedges verified information | **Sounds uncertain about settled facts** | MEDIUM |
| 12 | **7** | Silent after partial coverage zone | **Pretended to be comprehensive, then vanished** | MEDIUM |

### The Pattern

The most dangerous misunderstandings share one trait: **the guide says something that contradicts what the visitor can physically observe or read.** When the guide and the wall disagree, the wall always wins — and the guide looks dishonest.

---

## 4. Top Misunderstanding Risks (Ranked)

### Risk 1: The Guide Loses to the Wall (Cycles 9, 15, 18, 21, 24, 26, 27, 30)

**The problem**: The guide gives vague, hedged, or incorrect information about something the visitor can directly verify from the museum label.

**Why it's critical**: Every museum has labels. They are the visitor's ground truth. A guide that is less precise, less correct, or less certain than the 3x5 card on the wall has negative value. It would be better to say nothing.

**Current coverage**: The FAQ says "trust the label" — but the FAQ is dead copy.

**Frequency**: This will happen on a significant percentage of stops at curated-tier museums where the profile was built from general art historical sources rather than the museum's own catalog.

### Risk 2: The Guide Directs to Absent Content (Cycles 6, 22, 23, 25, 28, 29)

**The problem**: The guide gives specific physical-world directions (go here, see this) and the reality doesn't match.

**Why it's critical**: Audio guides are consumed in physical space. Every navigation claim is immediately verifiable. Unlike a web page where wrong information sits passively, wrong directions cause the visitor to physically act on false information.

**Current coverage**: One-time spoken caveat about temporary changes. No per-stop or per-direction qualifiers.

**Frequency**: Guaranteed to happen at curated-tier museums during temporary exhibitions, loans, and renovations.

### Risk 3: The Trust Copy Doesn't Reach the Visitor (Foundation Issue)

**The problem**: The `TRUST_MANIFESTO` (onboarding, scan explanation, FAQ) is dead copy. The credibility intro is spoken once at tour start. There is no revisitable, text-based explanation of the guide's behavior accessible during the visit.

**Why it's critical**: Every other mitigation depends on the visitor understanding the guide's limits. Without the trust framework, every refusal is a bug and every discrepancy is a lie.

**Current coverage**: Zero text-based, user-accessible trust communication.

**Frequency**: Affects every single user.

### Risk 4: Refusal Without Redirection (Cycles 2, 4, 5, 8, 11, 12, 13, 16, 19, 20)

**The problem**: The guide says "I don't know" without giving the visitor something actionable to do instead.

**Why it's critical**: In a physical museum, the visitor is standing there. "I don't know" with no next step makes the guide feel like a dead end. The visitor's internal monologue becomes: "Then why are you here?"

**Current coverage**: Some Q&A responses include suggestions ("ask museum staff"), but many are generic.

**Frequency**: Will happen on every visit for Q&A-active visitors.

### Risk 5: Selective Engagement Creates Dishonesty by Omission (Cycles 14, 17)

**The problem**: The guide discusses the positive aspects of an artist or artwork but refuses to engage with documented controversies or uncomfortable history.

**Why it's critical**: This is perceived not as a knowledge gap but as a editorial choice — the guide chose to tell you the nice story and suppress the difficult one. That's a form of dishonesty.

**Current coverage**: Cultural sensitivity system handles colonial/acquisition context in narration. But Q&A questions about these topics may hit generic refusal paths.

**Frequency**: Low per-visit, but high-impact when it occurs. Most likely at major museums with colonial collections (British Museum, Louvre, Met).

---

## 5. Mitigations

### 5A. Must-Ship Fixes (Before v1 Pilots)

| # | Mitigation | Addresses Risks | Effort | Impact |
|---|-----------|----------------|--------|--------|
| 1 | **Wire `TRUST_MANIFESTO` into the UI**: Show onboarding paragraph on first visit. Make FAQ accessible via help button. Show scan explanation on no-match. | Risk 3 (foundation) | Medium (~4-6 hrs) | **CRITICAL** — unlocks all other mitigations |
| 2 | **Add "trust the label" to the help overlay**: A single line in the help panel: "If the guide and the label disagree, the label is always right." | Risk 1 | Small (~1 hr) | HIGH — provides ground truth rule |
| 3 | **Make data freshness label legible**: Increase from 10px/50% to 12px/70%. Add museum name and coverage tier in plain language: "Guide covers 7 galleries of [Museum]'s permanent collection." | Risks 2, 7 | Small (~1 hr) | MEDIUM |

### 5B. Recommended for v1.1

| # | Mitigation | Addresses Risks | Effort |
|---|-----------|----------------|--------|
| 4 | **Per-stop "label deference" copy**: When guide states date/medium/attribution at curated tier, append "the label will have the definitive details." | Risk 1 | Medium |
| 5 | **Famous-work availability qualifier**: For `isFamousArtwork()` stops, add: "should be here — if not, it may be traveling." | Risk 2 | Small |
| 6 | **Tour boundary disclosure**: At last stop, say "That's our last stop — there's more to see, the museum's labels will take you from here." | Risk 3 | Small |
| 7 | **Category-aware Q&A redirects**: Route practical questions (bathroom, hours, tickets), opinion questions, and valuation questions to specific, warm redirect templates instead of generic refusal. | Risk 4 | Medium |
| 8 | **Acquisition context in Q&A path**: When Q&A question matches colonial/acquisition patterns, route to cultural sensitivity module rather than generic beyond-sources. | Risk 5 | Medium |
| 9 | **Over-hedging guard**: When provenance is `museum-verified` or `curated-verified`, don't use uncertainty phrasing. Present the information as sourced fact. | Risk 1 | Medium |
| 10 | **Landmark-based navigation**: Walking directions should use spatial landmarks ("toward the tall windows") not just room numbers. | Risk 2 | Large |

### 5C. Copy Tweaks (Specific Wording Changes)

#### Tweak 1: Q&A beyond-sources response (grounded-qa.ts)

**Current**:
> "That's a great question, but it goes beyond what I have in my sources."

**Proposed**:
> "That's a great question, but it's outside the records I have for this museum. The label or a staff member will have the most reliable answer."

**Rationale**: "Beyond my sources" is abstract. "Outside the records I have for this museum" is concrete and honest. Adding "the label" anchors the visitor to something physical.

#### Tweak 2: Uncertainty acknowledgment (uncertainty-handling.ts)

**Current**:
> "I don't have a definitive answer for that"

**Proposed**:
> "I don't have that specific detail in my records"

**Rationale**: "Definitive answer" implies the information exists but the guide is hedging. "That specific detail in my records" correctly attributes the gap to the guide's data, not the question's difficulty.

#### Tweak 3: Low-confidence disclaimer (spoken-script.ts)

**Current**:
> "I'm not fully sure about this—here's what public sources suggest."

**Proposed**:
> "I'm working from general knowledge here, not the museum's own records—here's what I can share."

**Rationale**: "Not fully sure" is vague about why. "Working from general knowledge, not the museum's own records" tells the visitor exactly what's happening and why the confidence is lower.

#### Tweak 4: Scan no-match (currently dead copy in TRUST_MANIFESTO)

**Current** (in TRUST_MANIFESTO, never shown):
> "That piece isn't in the guide's database yet."

**Proposed** (same text, but actually wire it):
> "That piece isn't in the guide's database yet. Try scanning the title on the wall label directly, or tell the guide what you're looking at and it will share what it can."

**Rationale**: Good copy — just needs to reach the user.

#### Tweak 5: Coverage tier "partial" message (live-museum-data.ts)

**Current**:
> "This museum has a curated profile with gallery layouts and key artworks based on verified art historical sources."

**Proposed**:
> "This guide covers [X] galleries and [Y] key works from [Museum]'s permanent collection, using published art historical sources. It's not exhaustive — the museum's own labels are always the complete record."

**Rationale**: Specific numbers set expectations. "Not exhaustive" is honest without being apologetic. "Labels are the complete record" redirects rather than apologizes.

#### Tweak 6: Help overlay (visit page)

**Current**: "I'm lost" (navigation-only)

**Proposed**: Add a second line:
> "About this guide — The guide uses verified sources but doesn't have everything. If it and the label disagree, trust the label. Tap for more."

**Rationale**: One sentence in the help overlay that summarizes the entire trust philosophy. This is the lowest-effort, highest-value change in this entire report.

---

## 6. Gap Summary

| Gap | Status | Impact |
|-----|--------|--------|
| `TRUST_MANIFESTO` not wired into UI | Dead copy | Every misunderstanding amplified |
| No per-stop provenance indicator (text) | Missing | Visitors can't see confidence level for what they're hearing |
| No FAQ accessible during visit | Dead copy | Visitors can't find explanations for guide behavior |
| No scan-failure explanation shown | Dead copy | Failed scans feel like bugs |
| Data freshness label nearly invisible | Ineffective | Visitors don't know when data was last updated |
| No tour boundary / coverage scope indicator | Missing | Visitors don't know what the guide covers |
| No category-aware Q&A refusal templates | Missing | All refusals feel the same |
| No "trust the label" guidance during visit | Dead copy | Label vs. guide discrepancies feel like errors |
| No famous-work availability qualifier | Missing | Navigation to absent works feels like deception |
| No post-tour guidance | Missing | Tour ends abruptly |

---

## 7. Verdict

**Hard Fails identified: 6** (Cycles 6, 18, 26, 27, 29, and the systemic dead-copy issue)

The system has invested heavily in trust communication — the Trust Manifesto, the credibility tiers, the uncertainty handling, the cultural sensitivity module. The copy is well-written, the philosophy is sound, and the refusal-first approach is the right call.

**The problem is delivery, not content.** The trust framework exists in source code but not in the visitor's experience. The most carefully crafted explanation of why the guide refuses to guess is sitting in a TypeScript constant that no UI component imports. The most important FAQ entry — "trust the label" — has never been rendered to a screen.

The single highest-leverage fix is **Mitigation #1: Wire `TRUST_MANIFESTO` into the UI.** Every other risk in this report is amplified by the visitor not understanding the guide's philosophy, and attenuated by the visitor having that context.

The second most dangerous pattern is **the guide losing to the wall** — giving vague, hedged, or incorrect information when a precise answer is physically present. The fix here is not better data (though that helps) but better *framing*: "The label will have the exact date" costs nothing and protects the guide's credibility completely.

If the guide would rather defer to the label than risk being wrong, every visitor should know that. Right now, no visitor does.
