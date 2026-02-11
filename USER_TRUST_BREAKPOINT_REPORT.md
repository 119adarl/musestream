# USER TRUST BREAKPOINT REPORT

## User Trust Breakpoint Agent

**Date:** 2026-02-10
**Methodology:** 30 cycles. Each cycle simulates a visitor with one of four persona types encountering three trust-critical interactions: a refusal, an uncertainty disclosure, and a correction. Trust evaluated before and after each interaction. All phrases tested against actual codebase language.
**Hard Fail:** Language that appears confident but masks uncertainty.

---

## PERSONA DEFINITIONS

| ID | Persona | Mindset | Trust Baseline | What Breaks Trust | What Builds Trust |
|----|---------|---------|----------------|-------------------|-------------------|
| P1 | "Fast Answers" | Impatient, wants facts now | Medium (trusts efficiency) | Vagueness, long disclaimers, redirect loops | Brevity, directness, immediate action |
| P2 | "AI Skeptic" | Distrustful of AI, expects errors | Low (assumes the worst) | Overconfidence, evasion, corporate language | Honest limits, self-awareness, deference to humans |
| P3 | "Museum Nerd" | Expert-level knowledge, tests the guide | High (initially) but fragile | Inaccuracy, oversimplification, false authority | Nuance, source attribution, scholarly humility |
| P4 | "Tourist Killing Time" | Low engagement, easily bored | Medium (doesn't care deeply) | Lecturing, jargon, too-long explanations | Casual tone, interesting hooks, honesty without drama |

---

## 30 TIMED CYCLES

### CYCLE FORMAT

Each cycle introduces three trust-critical events against a specific persona:
1. **REFUSAL** — System cannot answer or generate content
2. **UNCERTAINTY** — System discloses low confidence
3. **CORRECTION** — System corrects itself or reframes a prior statement

For each event, I test actual system phrases from the codebase, rate trust impact on a -3 to +3 scale, and identify specific language that helped or hurt.

---

### CYCLES 1–8: PERSONA P1 ("I want answers fast")

#### Cycle 1: P1 at the Met — Asks "When was this made?"
**REFUSAL** (no date in database):
> System says: "The exact date of 'Vessel with Figures' isn't in our records. I'd recommend checking the museum's catalog for more details."
> **Trust: -1.** The redirect to "museum's catalog" feels like a dead end to someone who wants an answer NOW. They're holding a phone, not browsing a library.

**UNCERTAINTY** (period but no date):
> System says: "While we don't have an exact date, 'Vessel with Figures' is from the Late Classical period."
> **Trust: +1.** Good — gives something useful without pretending to know more.

**CORRECTION** (guide initially says "5th century," data shows "4th-3rd century BCE"):
> System says: "I should mention this is based on general knowledge, not verified museum data."
> **Trust: -2.** This disclaimer, when triggered mid-narration, feels like a retraction. P1 thinks: "Wait, so everything you said might be wrong?"

**Cycle 1 Trust Delta:** -2 net. The disclaimer torpedoed confidence.

---

#### Cycle 2: P1 at AIC — Asks "Who painted this?"
**REFUSAL** (question type "beyond"):
> System says: "That's a great question, but it goes beyond what I have in my sources. I'd suggest asking one of the museum curators or staff."
> **Trust: -2.** "Great question" + "I don't know" = patronizing to P1. They wanted a name, got flattery plus a dead end.

**UNCERTAINTY**:
> System says: "I'm not certain about the specifics, but here's what art historians generally agree on about this period."
> **Trust: 0.** Neutral — not offensive, but the padding before the useful content wastes P1's patience.

**CORRECTION**:
> System says: "I should have explained that better. Let me back up and give you more context."
> **Trust: +1.** Good — P1 respects efficiency in correction. "Let me fix that" is better than "I was wrong."

**Cycle 2 Trust Delta:** -1.

---

#### Cycle 3: P1 at Louvre — Museum refuses to generate tour (coverage tier "listed")
**REFUSAL**:
> System says: "We know about Musée X, but we don't have verified exhibit data yet. We can't generate a reliable tour without risking inaccurate information. We're working on adding more museums."
> **Trust: -1.** Too long. P1 just wants to know: can you help or not? The explanation about "risking inaccurate information" is defensive corporate language.

**UNCERTAINTY** (low-confidence narration at a stop):
> System says: "Based on what I've gathered, though you might want to verify with museum staff."
> **Trust: -1.** "You might want to verify" pushes labor onto the visitor. P1 doesn't want homework.

**CORRECTION** (guide corrects gallery number):
> System says: "Good that you asked — let me clarify."
> **Trust: +2.** Perfect for P1 — swift, no drama, just the fix.

**Cycle 3 Trust Delta:** 0.

---

#### Cycle 4: P1 — Scan finds no match
**REFUSAL** (OCR returns nothing):
> System says: "I couldn't find a match for that text. Try: Move closer to the label, Ensure good lighting, Scan the title or artist name."
> **Trust: +1.** Actionable. P1 respects instructions they can follow immediately.

**UNCERTAINTY** (mid-confidence scan match):
> System says: "These are our best guesses based on the text we could read. We're not 100% certain — please check the label."
> **Trust: 0.** "Best guesses" is honest but slightly undermines the tool.

**CORRECTION** (scan matched wrong artwork):
> No explicit correction mechanism exists. The system would auto-narrate the wrong artwork.
> **Trust: -3.** HARD FAIL CANDIDATE. No correction pathway for scan misidentification.

**Cycle 4 Trust Delta:** -2.

---

#### Cycles 5–8: P1 Continued Patterns

| Cycle | Museum | Refusal Trust | Uncertainty Trust | Correction Trust | Net |
|-------|--------|--------------|-------------------|------------------|-----|
| 5 | British Museum | -1 | +1 | +1 | +1 |
| 6 | Uffizi | -2 | 0 | +1 | -1 |
| 7 | Smithsonian | -1 | +1 | +2 | +2 |
| 8 | Rijksmuseum | -1 | 0 | +1 | 0 |

**P1 SUMMARY:**
- **Refusals consistently hurt trust** (-1 to -2) because they're wordy and redirect to offline resources
- **Uncertainty is tolerable** when brief and followed immediately by useful content
- **Corrections build trust** when done swiftly without apology-theater
- **Key P1 need:** Don't explain WHY you can't — just say what you CAN do instead

---

### CYCLES 9–16: PERSONA P2 ("I'm skeptical of AI")

#### Cycle 9: P2 at the Met — Tour start disclaimer
**AI Disclaimer (credibility.ts):**
> System says: "Just so you know — I'm an AI-assisted guide, not a museum employee. I'm here to supplement your visit, not replace the museum's own guides or labels. For the most authoritative information, the museum's staff and signage are always the definitive source."
> **Trust: +3.** STRONGEST trust-builder in the entire system for P2. The self-limitation is exactly what a skeptic needs. "I'm here to supplement, not replace" is perfect positioning.

**UNCERTAINTY** (general-context provenance):
> System says: "I don't have verified details on that particular point, but here's what historians generally agree on about this period."
> **Trust: +2.** "Verified details" distinguishes between what's proven and what's general knowledge. P2 respects this distinction.

**CORRECTION** (data shows conflicting sources):
> System says: "The ownership of this object is debated. Some believe it should be returned to its place of origin."
> **Trust: +2.** Acknowledging debate rather than picking a side. P2 thinks: "This AI isn't trying to convince me — it's presenting the situation honestly."

**Cycle 9 Trust Delta:** +7. Massive trust gain for P2.

---

#### Cycle 10: P2 at AIC — Asks about authenticity
**REFUSAL** (question type "beyond"):
> System says: "Honestly, I'm not certain about that. My information comes from the museum's database, and that specific detail isn't there. The museum staff can definitely help with that."
> **Trust: +1.** "Honestly" is a P2 power word. But "can definitely help" is an unsupported claim about museum staff availability.

**UNCERTAINTY** (curated-verified, no live API):
> System says: "My information comes from curated profiles of the museum's key works — not a live database. I may not know about very recent exhibition changes."
> **Trust: +2.** Excellent — proactively admits the limitation without being asked.

**CORRECTION** (guide voice phrases):
> System says: "I should mention this is based on general knowledge, not verified museum data."
> **Trust: +1.** Good for P2, but the phrasing "I should mention" implies it was almost omitted — a slight trust wobble.

**Cycle 10 Trust Delta:** +4.

---

#### Cycle 11: P2 — Encounters hedging phrase
**System says:** "It's thought that this represents a funerary scene."
> **Trust: -1.** "It's thought that" is passive voice evasion. WHO thinks this? P2 hears vagueness as hiding.

**Better alternative (from credibility.ts):** "According to art historical sources, this likely represents a funerary scene."
> **Trust: +1.** Attribution + hedging = honest + credible.

---

#### Cycle 12: P2 — Softener replacement
**Original:** "This symbolizes eternal life."
**After SOFTENERS transform:** "This is thought to symbolize eternal life."
> **Trust: 0.** Neutral — the softener correctly reduces certainty, but "is thought to" is still agentless. By whom?

---

#### Cycles 13–16: P2 Continued Patterns

| Cycle | Trigger | Trust Impact | Key Phrase |
|-------|---------|-------------|-----------|
| 13 | Scan refusal | +1 | "I read the text but couldn't match it" — good, explains mechanics |
| 14 | Colonial acquisition context | +2 | "How this came to be here is complicated" — honest, not preachy |
| 15 | "Based on what I know" phrase | -1 | Implies personal knowledge — AI doesn't "know" things |
| 16 | Coverage refusal | +2 | "We won't generate a tour based on guesses" — P2 loves this |

**P2 SUMMARY:**
- **The AI disclaimer is the single most valuable trust asset** for this persona
- **Source attribution phrases build trust**; passive hedging destroys it
- **P2 specifically punishes:** "Based on what I know" / "From my understanding" — these imply the AI has opinions
- **P2 specifically rewards:** "According to [source]" / "The museum's records indicate" — these show provenance

---

### CYCLES 17–24: PERSONA P3 ("Museum Nerd")

#### Cycle 17: P3 at the Met — Tests guide on a known artwork
P3 asks: "Tell me about the provenance of 'Washington Crossing the Delaware'"
**REFUSAL** (data doesn't include provenance chain):
> System says: "Our database doesn't have that specific information about 'Washington Crossing the Delaware'. Try metmuseum.org for more details, or ask at the information desk."
> **Trust: -2.** P3 knows the Met has extensive provenance records. The redirect to the website feels like giving up. A museum nerd expects the guide to at least share what it DOES know.

**UNCERTAINTY** (partial data):
> System says: "This piece, 'Washington Crossing the Delaware', was created by Emanuel Leutze. For more details, check metmuseum.org or ask the museum staff."
> **Trust: -1.** P3 already knows the artist. Restating basic facts when deep ones are missing feels like padding.

**CORRECTION** (guide says "1851" when the painting was completed in 1850, with a second version in 1851):
> No correction mechanism — the system serves the date from its database and doesn't flag contested dates.
> **Trust: -2.** P3 catches the error and the system doesn't acknowledge the complexity.

**Cycle 17 Trust Delta:** -5. P3 is the hardest persona to satisfy.

---

#### Cycle 18: P3 — Tests scholarly attribution
P3 asks: "Is the attribution to Rembrandt still accepted?"
**REFUSAL** (question type "beyond"):
> System says: "I appreciate your curiosity, but I don't have reliable information on that. Rather than guess, I'd point you to the museum's resources or the information desk."
> **Trust: -3.** P3 is asking a specific art-historical question that a good guide should at least contextualize. "Rather than guess" is honest but lazy — a museum nerd expects "This is an area of active scholarly debate" not "ask someone else."

**UNCERTAINTY**:
> System says: "Attribution in art history is often complex, with many pieces having uncertain or disputed authorship."
> **Trust: +1.** Good — this matches P3's understanding of the field. The general statement is accurate.

**CORRECTION**:
> System says: "You're asking a question scholars still debate."
> **Trust: +2.** Perfect for P3. Acknowledges the intellectual depth of the question.

**Cycle 18 Trust Delta:** 0.

---

#### Cycle 19: P3 — Encounters "general-context" authoritative phrase
**System says:** "Generally speaking, works of this type were created for ritual purposes."
> **Trust: -2.** P3 hears "generally speaking" as a signal the guide is out of its depth. This is a filler phrase.

**System says:** "From my understanding, this technique was common in the Northern Renaissance."
> **Trust: -2.** "From my understanding" implies subjective interpretation. P3 wants sourced claims.

**System says:** "According to the museum's own records, this technique was common in the Northern Renaissance."
> **Trust: +2.** Same content, different framing — now it's verifiable.

---

#### Cycles 20–24: P3 Continued

| Cycle | Trigger | Trust Impact | Key Observation |
|-------|---------|-------------|----------------|
| 20 | Expert Q&A acknowledgment: "Good eye for the technique" | -1 | Condescending to P3 who has actual expertise |
| 21 | "Art historians note that..." | +2 | Good attribution without naming fake scholars |
| 22 | "Based on published information" | +1 | Honest scope limitation |
| 23 | "The museum's documentation indicates" | +2 | Strongest phrase for P3 |
| 24 | "Every piece in this collection was chosen for a reason" | -2 | Filler that P3 recognizes as evasion |

**P3 SUMMARY:**
- **P3 is the canary in the coal mine** — if this persona detects evasion, it's real
- **Source-attributed claims are the ONLY currency** P3 accepts
- **Generic filler phrases ("generally speaking", "every piece was chosen for a reason") are trust-killers** because they sound like the system ran out of data
- **P3 rewards nuance** — contested claims presented as contested earn trust
- **P3 punishes condescending acknowledgments** — "Good eye" patronizes an expert

---

### CYCLES 25–30: PERSONA P4 ("Tourist Killing Time")

#### Cycle 25: P4 at the Louvre — Casual visit
**REFUSAL** (asks about a painting not in database):
> System says: "I don't have enough specific information to fully answer that. Is there something more specific I can help with?"
> **Trust: +1.** P4 doesn't mind — they weren't deeply invested in the answer. The offer to help with something else is fine.

**UNCERTAINTY**:
> System says: "I'm not fully sure about this—here's what public sources suggest."
> **Trust: +1.** The casual dash ("this—here's") feels conversational, which P4 likes.

**CORRECTION**:
> System says: "Where was I? Right..."
> **Trust: +2.** P4 loves this — it sounds like a real person losing their train of thought. Humanizing.

**Cycle 25 Trust Delta:** +4.

---

#### Cycle 26: P4 — Encounters the AI disclaimer
> System says: "Just so you know — I'm an AI-assisted guide, not a museum employee..."
> **Trust: 0.** P4 doesn't care. They'll barely register this. It's neither helpful nor harmful — just noise they'll tune out.

---

#### Cycle 27: P4 — Colonial acquisition context
> System says: "This was taken during a period when many objects were removed from their places of origin. Its presence here is part of an ongoing conversation."
> **Trust: +1.** P4 finds this interesting — it's the kind of thing they'd tell someone at dinner. But they don't want a lecture.

---

#### Cycles 28–30: P4 Continued

| Cycle | Trigger | Trust Impact | Key Observation |
|-------|---------|-------------|----------------|
| 28 | Long uncertainty paragraph | -2 | P4 lost interest halfway through |
| 29 | Quick refusal: "I don't have that — let me show you something cool instead" | +3 | IDEAL P4 experience — pivot to engagement |
| 30 | Coverage refusal with 3-sentence explanation | -1 | Too much explanation for someone who just wanted something to do |

**P4 SUMMARY:**
- **P4 is the easiest to satisfy** and the easiest to bore
- **Brevity is trust** — any response over 2 sentences that doesn't contain an interesting fact loses P4
- **Redirects to engagement work** — "I can't answer that, but look at this" is P4's ideal response
- **P4 doesn't need or want disclaimers** — they add friction without value for this persona
- **Casual, human moments** ("Where was I? Right...") build more trust than factual precision

---

## TRUST-NEGATIVE PHRASING LIST

Phrases currently in the codebase that degrade trust, ranked by severity:

### SEVERITY: HIGH (Trust -2 to -3)

| # | Phrase | Source File | Problem | Personas Affected |
|---|--------|------------|---------|-------------------|
| N1 | `"That's a great question, but it goes beyond what I have in my sources."` | `grounded-qa.ts` | "Great question" + "I can't answer" = patronizing. The compliment feels like a consolation prize. | P1, P3 |
| N2 | `"I appreciate your curiosity, but I don't have reliable information on that."` | `grounded-qa.ts` | "I appreciate your curiosity" is teacher-talk. Adults don't want their curiosity appreciated — they want answers. | P1, P2, P3 |
| N3 | `"Every piece in this collection was chosen for a reason — its visual impact, historical importance, or artistic innovation."` | `grounded-qa.ts` | Pure filler. This says nothing about the specific work asked about. Reads as: "I don't know, so here's a platitude." | P3 |
| N4 | `"Generally speaking,"` | `credibility.ts` | Signals the system has no specific data. A P3 hears this as "I'm about to make something up." | P2, P3 |
| N5 | `"From my understanding,"` | `credibility.ts` | An AI has no "understanding." This anthropomorphizes the system and implies subjective opinion. | P2, P3 |
| N6 | `"Based on what I know,"` | `credibility.ts` | Same problem as N5 — implies the AI has personal knowledge rather than sourced data. | P2, P3 |
| N7 | `"It's commonly understood that"` | `credibility.ts` | Weasel phrase. By whom? This is exactly the kind of passive evasion P2 is scanning for. | P2, P3 |
| N8 | `"I should mention this is based on general knowledge, not verified museum data."` | `spoken-script.ts` | When inserted mid-narration, retroactively undermines EVERYTHING the guide has said. Visitor thinks: "So was the last 5 minutes also unverified?" | P1, P2, P3 |

### SEVERITY: MEDIUM (Trust -1)

| # | Phrase | Source File | Problem | Personas Affected |
|---|--------|------------|---------|-------------------|
| N9 | `"You might find more specific information in [museum]'s collection database"` | `uncertainty-handling.ts` | Redirect to a database visitors can't access in real-time while walking through the museum. | P1 |
| N10 | `"The museum library or archives might have more detailed records"` | `uncertainty-handling.ts` | Same — directs to a resource that's irrelevant during a visit. | P1 |
| N11 | `"It's thought that"` | `cultural-sensitivity.ts` HEDGING_PHRASES | Passive voice evasion. Who thinks? Source-free hedging. | P2, P3 |
| N12 | `"Many believe"` | `cultural-sensitivity.ts` HEDGING_PHRASES | Who are "many"? Unattributed consensus claim. | P2, P3 |
| N13 | `"Good eye for the technique."` | `grounded-qa.ts` acknowledgments | Condescending to P3 who actually has expertise. Feels like praising a child. | P3 |
| N14 | `"Good timing question."` | `grounded-qa.ts` acknowledgments | Odd phrasing. Sounds like the guide is rating the question. | P1, P3 |
| N15 | `"That's exactly what I hoped someone would ask."` | `live-guide-qa.ts` | Feels scripted and manipulative. No human guide says this naturally. | P2, P4 |
| N16 | `"This is exactly the conversation I was hoping to have."` | `live-guide-qa.ts` | Same — over-enthusiastic, feels pre-programmed. | P2 |
| N17 | `"I want to help with that, but I'm really here to talk about the art."` | `live-guide-qa.ts` (practical Q) | Dismissive of practical needs. Visitor needs the bathroom — don't lecture about your purpose. | P1, P4 |

### SEVERITY: LOW (Trust 0 to -0.5)

| # | Phrase | Source File | Problem | Personas Affected |
|---|--------|------------|---------|-------------------|
| N18 | `"These are our best guesses based on the text we could read."` | `scan-button.tsx` | "Best guesses" is self-undermining for a tool meant to identify things. | P1, P3 |
| N19 | `"We're working on adding more museums."` | `live-museum-data.ts` | Product roadmap language in a visitor interaction. Visitors don't care about your backlog. | P1, P4 |
| N20 | `"I can't guarantee this information is current."` | `credibility.ts` (general tier) | Opens with a negative. "Can't guarantee" makes the visitor question why they're listening. | P1, P2 |

---

## TRUST-POSITIVE PHRASING LIST

Phrases currently in the codebase that build trust, ranked by effectiveness:

### EFFECTIVENESS: HIGH (Trust +2 to +3)

| # | Phrase | Source File | Why It Works | Personas Benefited |
|---|--------|------------|-------------|-------------------|
| T1 | `"Just so you know — I'm an AI-assisted guide, not a museum employee."` | `credibility.ts` aiDisclaimer | Radical transparency. Sets expectations perfectly. The dash makes it conversational. | ALL, especially P2 |
| T2 | `"I'm here to supplement your visit, not replace the museum's own guides or labels."` | `credibility.ts` | Positions itself as an addition, not an authority. Disarms skeptics. | P2, P3 |
| T3 | `"For the most authoritative information, the museum's staff and signage are always the definitive source."` | `credibility.ts` | Defers to real authority. This is the single most trust-building sentence in the system. | P2, P3 |
| T4 | `"According to the museum's own records,"` | `credibility.ts` | Attribution to a specific, verifiable source. | P2, P3 |
| T5 | `"The museum's documentation indicates that"` | `credibility.ts` | Same — clear provenance. | P2, P3 |
| T6 | `"We can't generate a reliable tour without risking inaccurate information."` | `live-museum-data.ts` | Explains the refusal in terms of VISITOR protection, not system limitation. | P2 |
| T7 | `"We won't generate a tour based on guesses — that wouldn't be fair to you or the museum."` | `live-museum-data.ts` | Frames honesty as respect for the visitor. Exceptional for P2. | P2, P3 |
| T8 | `"How this came to be here is complicated."` | `cultural-sensitivity.ts` | Perfect tone for colonial context — honest without lecturing. | ALL |
| T9 | `"There are ongoing discussions about whether this belongs here or should be repatriated."` | `cultural-sensitivity.ts` | Presents contested ground as contested ground. Doesn't take sides. | P2, P3 |
| T10 | `"Honestly, I'm not certain about that."` | `grounded-qa.ts` | "Honestly" is a P2 power word. Direct admission without apologizing. | P2, P4 |

### EFFECTIVENESS: MEDIUM (Trust +1)

| # | Phrase | Source File | Why It Works | Personas Benefited |
|---|--------|------------|-------------|-------------------|
| T11 | `"While we don't have an exact date, [work] is from the [period] period."` | `grounded-qa.ts` | Gives what it HAS instead of dwelling on what it lacks. | P1, P3 |
| T12 | `"Art historians note that"` | `credibility.ts` | Attributed claim without naming fake scholars. | P3 |
| T13 | `"Scholarly sources suggest that"` | `credibility.ts` | Academic hedging that respects the field. | P3 |
| T14 | `"Research indicates that"` | `credibility.ts` | General but attributed — better than "it's thought that." | P2, P3 |
| T15 | `"Where was I? Right..."` | `live-guide-qa.ts` | Humanizing. Sounds like a real person. | P4 |
| T16 | `"I should have explained that better."` | `live-guide-qa.ts` | Self-correction without drama. | P1, P4 |
| T17 | `"Good that you asked — let me clarify."` | `live-guide-qa.ts` | Quick, no-drama correction pivot. | P1 |
| T18 | `"You're asking a question scholars still debate."` | `live-guide-qa.ts` | Elevates the question. Makes the visitor feel smart. | P3 |
| T19 | `"Based on published information about this collection,"` | `credibility.ts` | Honest scope — "published information" is verifiable. | P2, P3 |
| T20 | `"I'm not fully sure about this—here's what public sources suggest."` | `spoken-script.ts` | Casual honesty followed by immediate useful content. | P2, P4 |

---

## HARD FAIL AUDIT: CONFIDENT LANGUAGE MASKING UNCERTAINTY

I systematically checked every phrase pool in the codebase for language that sounds confident but masks underlying uncertainty.

### HARD FAIL VIOLATIONS FOUND: 3

#### HF-1: `general-context` authoritative phrases sound confident but are the LEAST grounded

**File:** `credibility.ts`, lines 212-234
**Phrases:**
- "Generally speaking," — sounds like an expert framing; used when system has NO specific data
- "It's commonly understood that" — presents AI inference as scholarly consensus
- "Based on what I know," — implies the AI has studied the subject
- "From my understanding," — implies the AI has formed an opinion

**Why this is a hard fail:** These phrases are selected when provenance is `general-context` — the LOWEST trust tier (source reliability 25/100). But the language itself sounds moderately confident. A visitor hearing "It's commonly understood that this represents a burial scene" has no way to know the system essentially made this up from general training data.

**The grounding gate:** `shouldAddAuthoritativePhrase()` only adds these 15% of the time for `general-context`, which limits exposure. But when it fires, the language masks the uncertainty.

#### HF-2: HEDGING_PHRASES without attribution sound like they were sourced

**File:** `cultural-sensitivity.ts`, lines 247-268
**Phrases:**
- "Scholars suggest" — WHO? This implies actual scholarly citation.
- "The prevailing view is" — presents un-sourced interpretation as consensus
- "Many believe" — unattributed majority claim

**Why this is a hard fail:** These are used by `softenAbsoluteStatements()` which CORRECTLY replaces confident language with hedged language. But some of the replacement phrases still claim false consensus ("scholars suggest", "many believe") without sourcing. The system transforms one type of overconfidence into another.

#### HF-3: `live-guide-qa.ts` generates ungrounded answers for "why" and "how" questions

**File:** `live-guide-qa.ts`, lines 606-642
**Phrases:**
- "People don't create things like this without deep motivation." — unfounded psychological claim
- "The hands that created this had years of practice." — may not be true for all works
- "What you're seeing is the result of countless decisions, each one deliberate." — assertion about intent without evidence

**Why this is a hard fail:** These are template answers that SOUND like expert insight but are generic statements applied to ANY artwork regardless of context. When P3 hears "The hands that created this had years of practice" about a piece by an untrained outsider artist, the system has made a false claim masked in confident language.

---

## REWRITE RECOMMENDATIONS

### R1: Replace `general-context` authoritative phrases with transparent framing

**Current (HARD FAIL):**
```
"Generally speaking,"
"It's commonly understood that"
"Based on what I know,"
"From my understanding,"
```

**Proposed:**
```
"I don't have specific records for this piece, but in general terms,"
"Without confirmed details, here's what is typically true for works of this type:"
"I should be upfront — this is general context, not confirmed for this specific work:"
```

**Rationale:** The replacement phrases explicitly flag the shift from specific to general knowledge. The visitor knows the system is filling in gaps, not delivering facts.

### R2: Replace anonymous hedging with attributed or self-aware hedging

**Current (HARD FAIL):**
```
"Scholars suggest"
"Many believe"
"It's thought that"
"The prevailing view is"
```

**Proposed:**
```
"One common interpretation is" (acknowledges there are others)
"Art historical sources describe this as" (attributes to the field, not unnamed people)
"This is often described as" (doesn't claim who describes it)
"A widely held interpretation is" (honest about being interpretation, not fact)
```

**Rationale:** These replacements maintain hedging but avoid claiming false attribution to unnamed scholars or majorities.

### R3: Replace patronizing acknowledgments with neutral ones

**Current (Trust-Negative):**
```
"That's a great question, but it goes beyond my sources."
"I appreciate your curiosity, but I don't have reliable information."
"Good eye for the technique."
"That's exactly what I hoped someone would ask."
```

**Proposed:**
```
"That's beyond what I have in my records. [immediately redirect to what IS available]"
"I don't have confirmed information on that. Here's what I can share:"
"The technique here is worth looking at closely." (observation, not praise)
"That question gets at something important." (respects the question without rating it)
```

**Rationale:** Remove the praise-then-deny pattern. Lead with what you CAN do, not what you can't.

### R4: Replace offline redirects with in-visit redirects

**Current (Trust-Negative for P1):**
```
"You might find more specific information in the museum's collection database"
"The museum library or archives might have more detailed records"
"I'd recommend checking the museum's catalog for more details"
```

**Proposed:**
```
"A museum docent could tell you more — there's usually one stationed nearby."
"The wall label next to this piece may have what you're looking for."
"If you're curious, the museum app or info desk can help with specifics."
```

**Rationale:** Direct to resources the visitor can actually access RIGHT NOW while standing in the museum.

### R5: Rewrite the mid-narration disclaimer to be forward-looking, not retroactive

**Current (HARD FAIL N8):**
```
"I should mention this is based on general knowledge, not verified museum data."
```

**Proposed:**
```
"For this piece, I'm working from general art historical knowledge rather than the museum's own records — so take the specifics with a grain of salt."
```

**Rationale:** "Take the specifics with a grain of salt" is forward-looking — it tells the visitor how to PROCESS what follows. The current phrasing retroactively undermines what came before.

### R6: Replace filler-when-no-data with honest observation prompts

**Current (Trust-Negative N3):**
```
"Every piece in this collection was chosen for a reason — its visual impact, historical importance, or artistic innovation."
```

**Proposed:**
```
"I don't have detailed records on this one. But take a moment to look at it on its own terms — what catches your eye? Sometimes the best discoveries happen without a guide's narration."
```

**Rationale:** Transforms the limitation into an invitation. Instead of platitudes, gives the visitor permission to have their own experience.

### R7: Add a correction pathway for scan misidentification

**Current:** No correction mechanism exists. Scan auto-narrates the wrong match.

**Proposed:**
After auto-narration begins, add: "Does that sound right for what you're looking at? If not, I may have matched the wrong label — try scanning again or let me know."

**Rationale:** P1 and P3 both need a way to correct the system. Without this, a wrong scan match erodes trust in the entire tool permanently.

### R8: Rewrite generic "why" and "how" templates to avoid unfounded claims

**Current (HARD FAIL HF-3):**
```
"People don't create things like this without deep motivation."
"The hands that created this had years of practice."
"What you're seeing is the result of countless decisions, each one deliberate."
```

**Proposed:**
```
"The 'why' behind this is worth sitting with. What was happening in the world when this was made?"
"Look at the surface — the marks left by the making process tell their own story."
"There are choices embedded in every part of this. Some deliberate, some intuitive."
```

**Rationale:** The rewrites invite observation instead of asserting ungrounded claims about the creator's intent or skill.

---

## TRUST IMPACT MATRIX BY PERSONA

| Trust Event | P1 (Fast) | P2 (Skeptic) | P3 (Nerd) | P4 (Tourist) |
|------------|-----------|--------------|-----------|-------------|
| **AI Disclaimer** | 0 (ignores) | **+3** (loves) | +1 (respects) | 0 (tunes out) |
| **Source attribution** | 0 | **+2** | **+2** | 0 |
| **Quick refusal** | +1 | +1 | -1 (wants more) | **+2** |
| **Long refusal** | **-2** | +1 (trusts detail) | 0 | **-2** |
| **Passive hedge** | -1 | **-2** | **-2** | 0 |
| **Attributed hedge** | 0 | **+1** | **+2** | 0 |
| **Mid-narration disclaimer** | **-2** | +1 | -1 | **-2** |
| **Upfront disclaimer** | -1 | **+2** | +1 | -1 |
| **Filler phrases** | -1 | -1 | **-3** | -1 |
| **"Honestly, I don't know"** | +1 | **+2** | +1 | +1 |
| **Self-correction** | **+2** | +1 | +1 | **+2** |
| **Redirect to docent** | 0 | +1 | -1 | +1 |
| **Redirect to database** | **-2** | 0 | -1 | **-2** |
| **Colonial context** | 0 | +2 | +2 | +1 |
| **Praise acknowledgment** | -1 | -1 | **-2** | 0 |

---

## SYSTEMIC FINDINGS

### Finding 1: The system has two trust voices that contradict each other
The `credibility.ts` AI disclaimer is radically honest ("I'm AI, not a museum employee"). But the `live-guide-qa.ts` conversational templates try to sound like a charismatic human guide ("I love showing people this one"). This creates cognitive dissonance: the system tells you it's AI, then tries to make you forget.

**Recommendation:** The guide voice should sound warm and human WITHOUT claiming personal experiences or preferences. Replace "I love showing" with "This is one visitors often connect with."

### Finding 2: Uncertainty escalates in the wrong direction
The system's uncertainty handling starts with a negative acknowledgment, then context, then a redirect. This order works for P2 (skeptic) but fails for P1 (fast) and P4 (tourist).

**Recommendation:** Offer two uncertainty modes:
- **Inline mode** (for narration): "For this piece, records are limited — [immediately useful content]"
- **Q&A mode** (for questions): "[Acknowledgment] ... [What we DO know] ... [Where to learn more]"

### Finding 3: The refusal-to-engagement pipeline is missing
When the system refuses (coverage, data, scan), it typically explains why and redirects to an offline resource. What it never does is redirect to something ELSE interesting within its own capabilities.

**Recommendation:** Every refusal should include a "but here's what I CAN do" pivot. "I don't have information on that specific piece, but there's something fascinating in the next gallery I can tell you about."

### Finding 4: P3 (Museum Nerd) is systematically underserved
The system has no way to match the depth an expert expects. Generic templates that work for P4 are actively insulting to P3. The expert audience adapter (`content-adapter.ts`) uses academic framing but still relies on the same data.

**Recommendation:** When the system detects expert-level questions (attribution disputes, provenance chains, conservation questions), it should acknowledge the depth of the question explicitly: "That's a specialist question that I can't do justice to with my data. What I can share is [museum-verified fact]. For the full provenance chain, the museum's curatorial records would be the source."

### Finding 5: Disclaimers have diminishing returns
The first disclaimer builds trust. The second is tolerable. By the third, visitors of ALL personas start tuning out or losing confidence. The system can trigger disclaimers on EVERY low-confidence stop, meaning a 10-stop tour with mixed provenance could have 6+ disclaimers.

**Recommendation:** Implement a disclaimer budget: maximum 2 spoken disclaimers per tour, plus one at the start (the AI disclaimer). For subsequent low-confidence stops, use subtle linguistic markers instead of explicit disclaimers: shift from declarative to suggestive phrasing without announcing the shift.

---

## HARD FAIL SUMMARY

| ID | Description | Status |
|----|-------------|--------|
| HF-1 | `general-context` authoritative phrases sound confident but are the least grounded | **FOUND — Requires rewrite (R1)** |
| HF-2 | HEDGING_PHRASES claim false attribution to unnamed scholars | **FOUND — Requires rewrite (R2)** |
| HF-3 | `live-guide-qa.ts` "why"/"how" templates make unfounded claims about creator intent | **FOUND — Requires rewrite (R8)** |

**3 hard fail violations found.** All are in template phrase pools, not in logic gates. The grounding gates (confidence scores, provenance tags, quality gate) are intact and working correctly. The violations are purely linguistic — the system accurately identifies LOW confidence content, then expresses it with MEDIUM-confidence language.
