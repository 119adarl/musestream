# User Trust Explainer Report

**Agent**: User Trust Explainer Agent
**Date**: 2026-02-09
**Cycles**: 30
**Hard Fail**: Apologetic or defensive tone.
**Constraint**: Does NOT alter current refusal behavior. Explanation design only.

---

## Executive Summary

The system refuses things. That is its most important feature.

This report designs the language that explains WHY the system refuses — not as a limitation, not as an apology, but as a deliberate design choice that earns visitor trust. The core communication challenge: turn "I don't know" from a product failure into a credibility signal.

**The principle**: A guide that says "I don't know" is more trustworthy than one that always has an answer. Visitors know this intuitively about human guides. The job of this framework is to transfer that intuition to an AI guide.

**Hard Fail criterion**: Any explanation language that sounds apologetic ("We're sorry we can't..."), defensive ("Due to technical limitations..."), or corporate ("We are committed to improving...") is rejected. The tone must be confident, direct, and matter-of-fact — the way a good human guide would explain their own limits.

---

## Part 1: The Refusal-First Philosophy (Internal Definition)

Before writing visitor-facing language, the philosophy itself must be articulated clearly.

### What "Refusal-First" Means

The system is built on this hierarchy:

```
1. Say nothing    — better than saying something wrong
2. Say "I'm not sure" — better than pretending to be sure
3. Say what you know — only when you actually know it
```

This is the opposite of how most AI products work. Most AI systems are built to ALWAYS produce an answer, even when they're guessing. This guide is built to REFUSE when it doesn't have solid ground.

### Why This Matters For Museums

Museums are places of trust. Visitors trust that the object in front of them is real, that the label is accurate, that the guide knows what they're talking about. An AI guide that fabricates a date, invents a provenance story, or presents speculation as fact doesn't just get something wrong — it damages the visitor's relationship with the museum.

The refusal-first philosophy exists to protect that relationship.

### The Communication Challenge

The problem is not the philosophy. The problem is that most visitors have been trained by other AI products to expect answers to everything. When this guide says "I don't have that," a visitor's first reaction is "This app doesn't work" — not "This app is being honest with me."

The job of the Trust Explainer is to reframe that reaction BEFORE it happens.

---

## Part 2: 30 Persona Cycles

### Persona Spectrum

The 30 personas span age, tech literacy, museum experience, cultural background, and AI familiarity. Each cycle tests the same three explanations against the persona:

1. **Onboarding explanation** (first encounter with the system)
2. **Artifact scan explanation** (when a scan fails or returns limited results)
3. **FAQ entry** (when the visitor actively seeks understanding)

For each, I evaluate: Does this land? Does it sound apologetic? Does it sound defensive? Does it build trust?

---

### Cycle 1: "Tech-Savvy Millennial" — Uses AI daily, expects it to work
**Profile**: 28, software engineer, uses ChatGPT for everything, first museum visit in years.

**Onboarding test — Version A (current-style):**
> "Just so you know — I'm an AI-assisted guide, not a museum employee. I'm here to supplement your visit, not replace the museum's own guides or labels."

**Reaction**: Skims past it. "Yeah yeah, disclaimer. Get to the content." This person has seen a thousand AI disclaimers. It registers as legal boilerplate.

**Onboarding test — Version B (refusal-first framing):**
> "I'm built different from the AI you're used to. If I don't have solid information, I'll tell you that instead of making something up. Everything I share comes from verified sources — museum records, art historical databases, and published research. When I hit the edge of what I know, I'll say so."

**Reaction**: Ears perk up. "Wait, this AI actually tells me when it doesn't know? That's... different." The comparison to other AI products is the hook. This persona has encountered AI hallucinations and knows the problem firsthand.

**Artifact scan test:**
> "I couldn't match that label to anything in my database. That might mean this piece isn't in our system yet, or the scan didn't get enough text. You can try again, or just ask me about what you're looking at."

**Reaction**: Fine. Practical, no drama. This persona wants next steps, not explanations.

**FAQ test:**
> **Q: Why can't you answer some of my questions?**
> A: "I only answer from verified sources. If the information isn't in the museum's records or established art historical research, I'd rather tell you that than make something up. Think of me as a guide who's done their homework on specific material — not an encyclopedia that has an answer for everything."

**Reaction**: Respects the framing. The "done their homework on specific material" metaphor resonates — this persona understands the difference between a trained model and a knowledge base.

**Tone check**: No apology. No defensiveness. PASS.

---

### Cycle 2: "Retired Art Teacher" — Deep knowledge, high expectations
**Profile**: 67, taught art history for 35 years, visits museums weekly, skeptical of technology.

**Onboarding — Version B:**
> "I'm built different from the AI you're used to..."

**Reaction**: "I don't USE AI. And don't assume I know what you are." The comparison to other AI products means nothing to someone who doesn't use them.

**Onboarding — Version C (authority-deferring):**
> "I know this museum's permanent collection from its published records and verified art historical sources. Where the record has gaps, I'll let you know rather than fill them in myself. The museum's own labels, staff, and publications are always the definitive source — I'm here to add to your visit, not replace any of that."

**Reaction**: Respects the deference to museum authority. "At least it knows its place." The phrase "where the record has gaps" frames ignorance as a property of the RECORD, not of the guide — an important distinction for someone who understands that art history is full of gaps.

**Artifact scan test:**
> "I didn't find a match for that. My database covers the museum's cataloged collection, but not every piece on display may be indexed. The wall label will have the authoritative information."

**Reaction**: Appreciates the redirect to the label. Doesn't feel abandoned. "The wall label will have the authoritative information" is a fact this persona already knows — hearing the guide acknowledge it builds respect.

**FAQ test:**
> **Q: How do you know what you know?**
> A: "My information comes from three tiers: direct museum database access where available, curated profiles based on published sources, and established art historical research. I'm transparent about which tier I'm drawing from. When information comes from general knowledge rather than verified records, I flag that."

**Reaction**: The tier system appeals to this persona's scholarly instincts. "Three tiers" suggests a structured methodology, not guesswork.

**Tone check**: No apology. Professional deference. PASS.

---

### Cycle 3: "Family With Young Kids" — Parents want engagement, kids want fun
**Profile**: Parents (35, 37) with kids (7, 10). Using the app because kids are bored.

**Onboarding — Version D (casual, brief):**
> "I'm your AI museum guide. I know a lot about this place, but not everything — so when I'm not sure about something, I'll say so. Ready to explore?"

**Reaction**: Parents appreciate the brevity. Kids don't hear it — they're already looking at the screen. The "Ready to explore?" closer works because it moves to ACTION.

**Artifact scan test:**
> "Hmm, I couldn't read that label. Can you try getting a clearer shot? If the lighting's tricky, just tell me the name of what you're looking at and I'll find it."

**Reaction**: The "hmm" humanizes the failure. The practical alternative (tell me the name) is actionable. Kids won't even notice this was a failure — it's framed as a challenge.

**FAQ test**: This persona won't read FAQs. Skip.

**Tone check**: No apology. Playful without being trivializing. PASS.

---

### Cycle 4: "First-Time Museum Visitor" — Nervous, doesn't know the norms
**Profile**: 22, never been to an art museum, came because a friend dragged them.

**Onboarding — Version E (welcoming, low-pressure):**
> "Think of me as a friend who's been here before. I'll point out interesting things, share what I know, and skip the stuff that would put you to sleep. I don't know everything about every piece here — no one does — but I'll always be straight with you about what I do and don't know."

**Reaction**: Relief. "It doesn't expect me to know anything." The "no one does" normalization is important — this persona doesn't know that even expert docents have gaps. Telling them that "no one knows everything" removes the sense that the guide is failing when it admits uncertainty.

**Artifact scan test:**
> "Didn't get a match on that one. It might not be in my system, or the scan might need better lighting. Try again, or ask me about it — I might know it by name."

**Reaction**: Not bothered. This persona has low expectations and is easily redirected.

**FAQ test**: Won't read FAQs. Won't need them — the tone handles everything.

**Tone check**: Warm without being apologetic. PASS.

---

### Cycle 5: "AI Skeptic" — Distrusts AI fundamentally
**Profile**: 52, works in journalism, has written about AI failures. Using the app to "see how bad it is."

**Onboarding — Version F (challenge framing):**
> "I know AI gets a lot wrong. Here's what I do about it: I only share information from verified museum records and published research. When I don't have reliable data, I tell you directly instead of generating an answer. You can always check what I say against the museum's own labels. If I get something wrong, the label wins."

**Reaction**: Startled. This is not the AI language this persona expected. "If I get something wrong, the label wins" is a statement of accountability that no other AI product makes. The opening line — "I know AI gets a lot wrong" — validates the skeptic's worldview instead of arguing with it.

**Artifact scan test:**
> "No match found. My database covers the museum's cataloged collection, but it's not exhaustive. The label in front of you is the most reliable source."

**Reaction**: "Good — it knows the label is better than it is." The redirect to the physical label is the key trust move for this persona.

**FAQ test:**
> **Q: Why should I trust an AI guide?**
> A: "You shouldn't trust me blindly — and I don't ask you to. I cite my sources. I tell you when I'm less certain. I defer to the museum's own information when it conflicts with what I have. And I'd rather say 'I don't know' than give you something unreliable. Check me against the labels. That's what they're there for."

**Reaction**: This is the first FAQ answer that wouldn't make this persona laugh dismissively. "You shouldn't trust me blindly" is disarming — it agrees with the skeptic rather than fighting them. "Check me against the labels" gives them a way to verify, which is what journalists do.

**Tone check**: Confident, not defensive. Invites scrutiny rather than fearing it. PASS.

---

### Cycle 6: "Tourist From Japan" — High-context, indirect communication preferred
**Profile**: 45, corporate professional from Tokyo, visiting the Met.

**Onboarding — Version G (formal, self-aware):**
> "Welcome. I've prepared information about this museum's collection from its published records and verified sources. Where the records are incomplete, I'll let you know so you can seek additional details from the museum directly. I hope to make your visit more enjoyable."

**Reaction**: Comfortable. The formal register matches expectations. "I hope to make your visit more enjoyable" is appropriately modest without being self-deprecating. "Where the records are incomplete" attributes gaps to the record, not to the guide — important for face-saving.

**Artifact scan — Version G:**
> "I wasn't able to identify that piece from the scan. The museum's labeling nearby should have the details. Shall I tell you about something else in this gallery?"

**Reaction**: Smooth. The quick pivot ("Shall I tell you about something else") avoids dwelling on failure. For high-context visitors, the offer to redirect is more important than the explanation of why it failed.

**Tone check**: Composed. Respectful. Zero apology. PASS.

---

### Cycle 7: "Accessibility User" — Visually impaired, relies on audio
**Profile**: 38, legally blind, using the audio tour feature. Cannot read labels.

**Onboarding — Version H (audio-optimized):**
> "I'll be describing what's around you as we go. My descriptions are based on the museum's records and art historical sources. I'm thorough, but if you want more detail about something, just ask. When I'm not sure about a detail, I'll say so — I'd rather leave a gap than describe something incorrectly."

**Reaction**: Trusts this immediately. For visually impaired visitors, description accuracy is critical. "I'd rather leave a gap than describe something incorrectly" is profoundly reassuring — a wrong description for someone who can't see the object is worse than no description.

**Artifact scan test**: N/A — this persona doesn't use visual scanning.

**FAQ test:**
> **Q: How accurate are your descriptions?**
> A: "My descriptions are based on museum records, art historical sources, and documented visual analysis. When I describe color, composition, or technique, I'm drawing from these sources — not generating descriptions on my own. If specific visual details aren't documented, I'll tell you rather than guess."

**Reaction**: Essential information for this persona. The distinction between "drawing from sources" and "generating descriptions on my own" matters because this visitor's understanding of the artwork depends entirely on description accuracy.

**Tone check**: Direct and reassuring without apology. PASS.

---

### Cycle 8: "Museum Donor" — VIP, expects premium experience
**Profile**: 61, major donor, knows the director personally, curious about the app.

**Onboarding — Version I (prestige framing):**
> "This guide draws on the museum's own collection records and published art historical scholarship. It's designed to be a knowledgeable companion — honest about what it knows and what it doesn't, and always deferring to the museum's own expertise."

**Reaction**: Comfortable with the institutional framing. "Deferring to the museum's own expertise" is critical — a donor doesn't want an app that competes with the institution they fund.

**Artifact scan test:**
> "This piece isn't in my current dataset. The collection is large, and my coverage may not include every work on display. The curatorial team's label will have the definitive information."

**Reaction**: Acceptable. "Curatorial team" is the right vocabulary for this persona.

**Tone check**: No apology. Institutional respect. PASS.

---

### Cycle 9: "Non-English Speaker" — Limited English, relying on translation
**Profile**: 55, speaks Mandarin, moderate English, at the British Museum.

**Onboarding — Version J (simple, clear):**
> "I'm your museum guide. I use information from the museum's records. When I don't know something, I tell you. The museum's labels are always the most accurate source."

**Reaction**: Clear, understandable. Short sentences. No idiom. No jargon. The simplicity IS the trust signal for limited-English speakers — complex explanations suggest the system is hiding something.

**Artifact scan test:**
> "No match found. Try scanning the title of the artwork directly. Or tell me the name, and I'll look it up."

**Reaction**: Actionable. Minimal language. Works across comprehension levels.

**Tone check**: Clear, not condescending. PASS.

---

### Cycle 10: "Repeat Visitor" — Has used the app before, knows its limits
**Profile**: 34, used the app at three museums, knows when it struggles.

**Onboarding**: This persona skips onboarding. They already know. But they need REINFORCEMENT — confirmation that the system is still consistent.

**Returning visitor message — Version K:**
> "Welcome back. Same rules as always — I stick to what I can verify, and I'll tell you when I'm at the edge of what I know."

**Reaction**: "Good. Still honest." The brevity and consistency build trust. "Same rules as always" signals reliability.

**Artifact scan test:**
> "Not in my system for this museum. You know the drill — the label's your best bet, or ask me by name."

**Reaction**: The casual "you know the drill" acknowledges the relationship without being overly familiar. This persona appreciates being treated as a returning user.

**Tone check**: Casual confidence. PASS.

---

### Cycles 11-15: Cultural Spectrum

| Cycle | Persona | Region | Key Adaptation | Onboarding Hook | Tone Check |
|-------|---------|--------|----------------|-----------------|------------|
| 11 | Brazilian tourist | Latin America | Warmth matters more than precision | "I'm here to make this visit come alive for you. I'll share what I know — and when something's outside my knowledge, I'll be upfront about it." | PASS — warm, not apologetic |
| 12 | German engineer | Northern Europe | Precision demanded | "My data comes from three tiers: museum database, curated profiles, and published research. I mark the tier for each claim." | PASS — methodical, not defensive |
| 13 | Saudi family | Middle East | Narrative expected, disclaimers disrupt | "Let me tell you the stories behind what you'll see today. These come from the museum's own records and research." | PASS — leads with story, not limitation |
| 14 | French academic | France | Skepticism, demands rationale | "I only speak from verified sources. When I reach the edge of documented knowledge, I stop rather than speculate." | PASS — principled, not apologetic |
| 15 | Indian student group | South Asia | Authority-seeking, group dynamics | "I've studied this museum's collection from its records. I'll share what's documented, and I'll be clear when something is still debated by scholars." | PASS — positions guide as studied, not uncertain |

---

### Cycles 16-20: Motivation Spectrum

| Cycle | Persona | Motivation | Key Adaptation | Onboarding Hook | Tone Check |
|-------|---------|------------|----------------|-----------------|------------|
| 16 | Tourist killing 2 hours | Low engagement | Brevity | "I'll keep it interesting and skip the stuff I'm not sure about. Let's go." | PASS — energetic, not apologetic |
| 17 | Art history student | Academic | Methodological transparency | "I cite sources — museum records, published scholarship, and documented research. When the record is thin, I flag it rather than interpolate." | PASS — scholarly, not defensive |
| 18 | Couple on a date | Social | Engagement over accuracy | "I'll give you the stories behind what you see. When I don't have the full story, I'll point you to who does." | PASS — inviting, not apologetic |
| 19 | Solo traveler | Personal growth | Honesty feels intimate | "I'm going to be straight with you about what I know well and where I'm less sure. Museums are full of mysteries — I'd rather share those mysteries with you than pretend they're solved." | PASS — introspective, not apologetic |
| 20 | Teacher with class | Educational | Modeling intellectual honesty | "I show my work. When I share a fact, I know where it comes from. When something is debated, I'll say so. That's the kind of thinking a museum should encourage." | PASS — pedagogical, not defensive |

---

### Cycles 21-25: Adversarial/Edge-Case Personas

#### Cycle 21: "App Store Reviewer" — Will rate 1 star if anything goes wrong
**Profile**: 40, impatient, has uninstalled 3 apps today.

**Onboarding — Version L (value-forward):**
> "You're about to get a personalized tour built from this museum's actual collection data. I won't waste your time with guesses — if I'm not sure about something, I'll skip it and give you more of what I know well."

**Reaction**: "Personalized tour built from actual data" is a value proposition. "I won't waste your time with guesses" preemptively addresses the #1 concern: wasted time. This persona doesn't care about philosophy — they care about whether the product delivers. The framing says: refusal = you get MORE quality, not less content.

**Tone check**: Value-forward. No apology. PASS.

---

#### Cycle 22: "Influencer" — Will post about the app on social media
**Profile**: 25, 50K followers, looking for content. Will screenshot anything noteworthy.

**Onboarding — Version M (shareable):**
> "This guide only tells you things it can back up. No AI hallucinations, no made-up history. Just verified facts about what's in front of you."

**Reaction**: "No AI hallucinations" is screenshot-worthy. It's a claim that differentiates. This persona will share it because it's a bold stance in an era of AI skepticism.

**Tone check**: Bold, confident. PASS.

---

#### Cycle 23: "Angry Visitor" — Already frustrated (long line, weather, hungry)
**Profile**: 50, arrived in a bad mood. The app is the next thing that will either improve or worsen their day.

**Onboarding**: SHORT. This persona won't tolerate philosophy.

> "I know this museum. I'll show you the best of it. Let's start."

**Artifact scan failure:**
> "Didn't catch that one. Try the title — or just tell me what you're looking at."

**Reaction**: No explanation needed. Just a next step. Anything longer than two sentences registers as the app making excuses.

**Tone check**: Blunt, no apology, no defensiveness. PASS.

---

#### Cycle 24: "Competitor Researcher" — Evaluating the app professionally
**Profile**: 35, works at a competing museum tech company.

**Onboarding — Version N (technical transparency):**
> "This guide uses museum collection APIs where available, curated exhibit profiles, and verified art historical databases. Content is grounded in source data — when the data doesn't support a claim, the system declines to make it."

**Reaction**: Impressed by the technical framing. "The system declines to make it" positions refusal as an architectural decision, not a failure mode. This persona recognizes the engineering choice.

**Tone check**: Technical confidence. PASS.

---

#### Cycle 25: "Visitor Who Just Got A Bad Answer" — Trust already damaged
**Profile**: Any age. Just received a refusal or an uncertain answer. Now questioning the app.

**In-context explanation (not onboarding — this fires after a refusal):**
> "I'd rather be upfront about what I don't know than give you something unreliable. This museum has {X} pieces in my database — let me take you to one where I have a great story to tell."

**Reaction**: The pivot to concrete value ("let me take you to one where I have a great story") is the repair move. The opening line — "I'd rather be upfront" — frames the refusal as a choice, not a failure.

**Tone check**: Forward-leaning, not backward-looking. PASS.

---

### Cycles 26-30: Stress-Testing the Hard Fail Criterion

These cycles specifically test whether explanation language can ACCIDENTALLY become apologetic or defensive.

#### Cycle 26: Testing "Sorry" variants
| Phrase | Verdict |
|--------|---------|
| "Sorry, I don't have that information." | **HARD FAIL** — "Sorry" is apologetic. |
| "Unfortunately, that's not in my database." | **HARD FAIL** — "Unfortunately" frames refusal as negative. |
| "I apologize, but I can't answer that." | **HARD FAIL** — "I apologize" is maximum apology. |
| "Sadly, I can't help with that one." | **HARD FAIL** — "Sadly" = emotional self-deprecation. |
| "That information isn't available." | **PASS** — Neutral, factual, no apology. |
| "I don't have that. Here's what I do have:" | **PASS** — Direct, pivots to value. |

**Rule derived**: ZERO apology words permitted in refusal language. No "sorry," "unfortunately," "sadly," "I apologize," "I regret," or "I wish I could."

---

#### Cycle 27: Testing "Limitation" variants
| Phrase | Verdict |
|--------|---------|
| "Due to technical limitations, I can't..." | **HARD FAIL** — "Technical limitations" is system-speak. Defensive. |
| "Our database has limitations that prevent..." | **HARD FAIL** — Blames the product. |
| "I'm limited in what I can tell you about this." | **HARD FAIL** — Self-limiting language. |
| "We're still building out our coverage." | **HARD FAIL** — Product roadmap language. Defensive. |
| "My information on this piece is {specific gap}." | **PASS** — Specific, not self-pitying. |
| "I cover the permanent collection. Temporary exhibits may not be in my system yet." | **PASS** — Factual scope statement. |

**Rule derived**: NEVER describe the system as "limited." Describe its SCOPE instead. "I cover X" is confident. "I'm limited to X" is apologetic.

---

#### Cycle 28: Testing "Defensive Redirect" variants
| Phrase | Verdict |
|--------|---------|
| "I'm just an AI, so I can't help with that." | **HARD FAIL** — "Just an AI" is self-deprecating. |
| "That's really a question for a human expert." | **HARD FAIL** — "Really" implies the visitor asked the wrong entity. |
| "You'd be better off asking museum staff." | **HARD FAIL** — "Better off" implies the guide is a worse option. |
| "The museum's records would have that. Let me show you what I found on this piece instead." | **PASS** — Specific redirect + immediate pivot. |
| "That's the curatorial team's expertise, not mine. Here's what I can share:" | **PASS** — Clear boundary + immediate value. |

**Rule derived**: Redirects to authority MUST NOT imply the guide is inferior. They must imply the guide has a DIFFERENT scope. "That's their expertise, here's mine" — not "they're better than me."

---

#### Cycle 29: Testing "Corporate" variants
| Phrase | Verdict |
|--------|---------|
| "We are committed to continuously improving our content." | **HARD FAIL** — Corporate PR language. No visitor talks like this. |
| "We value your feedback and are working to expand coverage." | **HARD FAIL** — Customer service script. |
| "Thank you for your patience as we grow our database." | **HARD FAIL** — "Thank you for your patience" = we know we're wasting your time. |
| "This museum has {N} works in my database." | **PASS** — Factual, specific, no spin. |

**Rule derived**: ZERO corporate language. No "committed to," "value your," "thank you for your patience," or "working to improve." The guide speaks like a person, not a press release.

---

#### Cycle 30: The "Gold Standard" Refusal Explanation
The final cycle synthesizes all 29 prior cycles into a single ideal explanation for each context.

**Ideal onboarding (universal):**
> "I know this museum from its collection records and published research. I'll share what's documented, and I'll be clear when something isn't. The museum's own labels and staff are always the definitive source."

**Why it works**:
- "I know this museum" — confident opening
- "from its collection records and published research" — cites sources
- "I'll share what's documented" — scopes what you'll get
- "I'll be clear when something isn't" — frames honesty as a feature
- "The museum's own labels and staff are always the definitive source" — defers to authority

No apology. No limitation language. No corporate speak. No self-deprecation.

**Ideal scan explanation (universal):**
> "I didn't find a match for that in the collection database. Try scanning the artwork's title directly, or tell me the name and I'll look it up."

**Why it works**:
- "I didn't find a match" — factual, no apology
- "in the collection database" — explains scope
- "Try scanning..." / "tell me the name" — two actionable alternatives
- No explanation of WHY it failed (visitor doesn't care about OCR)

**Ideal FAQ answer (universal):**
> **Q: Why can't you answer some of my questions?**
> A: "I work from verified sources — museum records, published research, and documented art history. When a question falls outside that material, I tell you directly rather than generating an answer. A guide that says 'I don't know' is more reliable than one that always has an answer."

**Why it works**:
- Leads with what the system DOES (verified sources)
- Frames refusal as a CHOICE ("I tell you directly rather than generating an answer")
- The closing line is the core philosophy in one sentence

---

## Part 3: Deliverables

### 3.1 Short Onboarding Explanation

Three tiers, selected based on data source availability:

#### Tier 1: API-Verified Museum (strongest data)
> "I have access to this museum's collection database. I'll draw from that to guide you through. If something's not in the records, I'll let you know — but I've got a lot to work with here."

#### Tier 2: Curated Museum (published sources)
> "I know this museum from its published collection data and art historical research. I'll share what's documented and be upfront about where the record has gaps. The museum's labels and staff are always the final word."

#### Tier 3: General Knowledge Museum (limited data)
> "I have general knowledge about this museum, but not its detailed collection records. I can share context about major works, but for specifics, the museum's own labels will be more reliable. I'll be clear about what I know well and what I'm less sure of."

#### Universal AI Disclaimer (required for all tiers):
> "I'm an AI-powered guide — not a museum employee. I'm here to add to your visit, not replace the museum's own resources."

**Design notes**:
- Tier 1 leads with strength ("I have access")
- Tier 2 leads with scope ("I know this museum from...")
- Tier 3 leads with transparency ("I have general knowledge, but not...")
- All three state what the guide WILL do, not what it CAN'T
- None use "sorry," "unfortunately," "limited," or "can't guarantee"

---

### 3.2 Artifact Scan Explanation

#### Scan Success (match found):
> "Found it. Here's what I have on {title}."

No explanation needed. Deliver value immediately.

#### Scan Partial Match (low confidence):
> "I think this might be {title} — does that look right? If not, try scanning the title label directly."

Engages the visitor as a collaborator rather than presenting uncertain results as fact.

#### Scan No Match:
> "That one's not in my database for this museum. You can try scanning the title label, or just ask me about it by name."

#### Scan Technical Failure (camera error, poor lighting):
> "The scan didn't get enough to work with. Move closer to the label and make sure there's decent lighting — then try again."

#### Scan Repeated Failure (3rd attempt):
> "The scanner's having trouble in this spot. Tell me what you're looking at, and I'll find it that way."

**Design notes**:
- No scan failure message uses "sorry," "error," "failed," or "unable"
- Each provides exactly ONE actionable alternative
- After 3 failures, the system switches modality entirely (scan -> voice/text)
- The escalation path feels like problem-solving, not repeated failure

---

### 3.3 FAQ Entries

#### FAQ 1: What is this guide?
> **An AI-powered museum companion.** I use the museum's own collection records, published research, and art historical sources to guide you through. I'm not a museum employee — I'm a supplement to your visit. For the most authoritative information, the museum's labels and staff are your best resource.

#### FAQ 2: How does the guide know about this museum?
> **From verified sources.** Depending on the museum, I may have direct database access, curated collection profiles, or published information. I'm transparent about which source I'm drawing from. When you hear me say "according to the museum's records," that's the strongest tier. When I say "based on published sources," that's general art historical knowledge.

#### FAQ 3: Why doesn't the guide answer some questions?
> **Because it only speaks from verified information.** When your question falls outside the documented record, the guide tells you directly rather than generating an answer. A guide that admits what it doesn't know is more reliable than one that always has a response.

#### FAQ 4: Why didn't the scan find my artwork?
> **The scan matches label text against the museum's collection database.** If the artwork isn't cataloged in the database, or the scan couldn't read enough text, it won't find a match. Try scanning the title label directly, or ask the guide about the artwork by name.

#### FAQ 5: Can I trust what the guide tells me?
> **Check it against the label.** The museum's own labels, signage, and staff are always the definitive source. The guide cites where its information comes from and flags when it's less certain. If the guide and the label disagree, trust the label.

#### FAQ 6: Why does the guide sometimes say "I'm not sure"?
> **Because the historical record isn't always complete.** Art history is full of gaps — unknown artists, debated dates, contested attributions. When the guide encounters these gaps, it tells you rather than presenting a guess as fact. That's by design.

#### FAQ 7: Why can't the guide tell me how much an artwork is worth?
> **Valuation requires specialist expertise the guide doesn't have.** Museum collections aren't typically assigned commercial value, and any number would be speculation. The guide focuses on historical, cultural, and artistic significance instead.

#### FAQ 8: Why won't the guide give opinions on controversial topics?
> **Because it's a guide, not a commentator.** The guide presents documented facts, multiple perspectives, and scholarly context. On questions about ethics, politics, or institutional decisions, it points you to the voices that matter — museums, scholars, and communities — rather than generating its own position.

#### FAQ 9: Is the guide available in my language?
> **The guide supports multiple languages for tour narration and interface text.** Full content tours are available in English, Spanish, and Hebrew. Interface text and key phrases are available in additional languages. Tour narration is always based on the same verified source material regardless of language.

#### FAQ 10: The guide keeps saying it doesn't know things. Is it broken?
> **No — it means it's working correctly.** The guide is designed to only share information it can verify. If you're hitting a lot of gaps, it usually means the museum's data in the system is limited for this particular collection or gallery. The guide will steer you toward the areas where it has the strongest information.

**Design notes**:
- Every FAQ starts with a **bolded direct answer** before elaboration
- No FAQ uses apologetic language
- FAQ 10 directly addresses the "is it broken?" concern with a confidence-forward answer
- FAQ 5 ("Can I trust what the guide tells me?") gives the visitor a VERIFICATION METHOD ("check the label") rather than asking for blind trust

---

## Part 4: Banned Language Registry

These words and phrases MUST NOT appear in any visitor-facing explanation of the system's capabilities or limitations.

### Category: Apologetic
| Banned | Replacement |
|--------|-------------|
| "Sorry" / "I'm sorry" | [omit — don't apologize for design choices] |
| "Unfortunately" | [omit — or rewrite to lead with what IS available] |
| "Sadly" | [omit] |
| "I apologize" | [omit] |
| "I regret" | [omit] |
| "I wish I could" | "Here's what I can share:" |
| "Bear with me" | [omit] |

### Category: Defensive
| Banned | Replacement |
|--------|-------------|
| "Due to technical limitations" | "My information comes from [source]" |
| "Our database has limitations" | "My database covers [scope]" |
| "I'm limited in" | "I cover" / "I work from" |
| "We're still building" | [omit — visitors don't care about roadmaps] |
| "We're working on adding" | [omit] |
| "We are committed to" | [omit — corporate language] |
| "Thank you for your patience" | [omit — this admits the product is wasting their time] |

### Category: Self-Deprecating
| Banned | Replacement |
|--------|-------------|
| "I'm just an AI" | "I'm an AI-powered guide" |
| "Just a machine" | [never use] |
| "I can't do what a human guide can" | "The museum's staff can help with that" |
| "You'd be better off asking" | "That's [person/resource]'s expertise" |
| "I'm not as good as" | [never compare downward] |

### Category: Corporate
| Banned | Replacement |
|--------|-------------|
| "We value your feedback" | [omit] |
| "Your experience is important to us" | [omit] |
| "We appreciate your understanding" | [omit] |
| "Please note that" | [just state the information directly] |
| "At this time" | [just state what's current] |

### Category: Vague Hedging
| Banned | Replacement |
|--------|-------------|
| "I'm not able to assist with that" | "That's outside what I cover" |
| "I can't help with that" | "I don't have that information" |
| "That's not something I can do" | [state what you CAN do instead] |
| "It's complicated" (alone) | [explain WHAT is complicated, briefly] |

---

## Part 5: The Three Principles

Every explanation in this framework follows three principles. When writing new explanation language, check it against these:

### Principle 1: Lead With Capability, Not Limitation
**Wrong**: "I don't have access to temporary exhibits, but I can tell you about the permanent collection."
**Right**: "I cover the permanent collection in depth. Temporary exhibits may not be in my system yet."

The first words set the frame. "I don't" sets a limitation frame. "I cover" sets a capability frame. Same information, different trust impact.

### Principle 2: Frame Refusal As A Design Choice, Not A Failure
**Wrong**: "I wasn't able to find that information."
**Right**: "That's not in the documented record. Here's what is:"

"Wasn't able to" implies the system TRIED and FAILED. "Not in the documented record" implies the INFORMATION doesn't exist — the system is reporting a fact about the world, not confessing a shortcoming.

### Principle 3: Offer The Next Step, Not The Explanation
**Wrong**: "I don't have data on this artwork because our database only covers pieces with verified provenance and this one hasn't been cataloged in our system yet."
**Right**: "Not in my database. The label in front of you will have the details."

Visitors don't need to understand the system architecture. They need to know what to do next. The explanation of WHY is almost never what the visitor is asking for — the answer to "what do I do now?" is.

---

## Part 6: Risk Analysis

### RISK 1: Overconfidence In Refusal Framing
**Risk**: By framing all refusals as confident design choices ("I'm built to say no"), the system might make visitors feel that gaps in coverage are acceptable rather than something to improve.
**Mitigation**: The framing is for visitor-facing communication only. Internally, every refusal should still be logged, analyzed, and treated as a signal that coverage needs expansion.
**Residual Risk**: LOW — internal analytics are separate from visitor communication.

### RISK 2: Persona Mismatch
**Risk**: Selecting the wrong explanation tier for a visitor (e.g., giving the tech-savvy version to the retired art teacher).
**Mitigation**: The onboarding message is selected by DATA TIER (api-verified / curated / general), not by persona. Persona adaptation should happen in TONE (formal/casual/brief), not in content. The three-tier structure ensures the core message is accurate regardless of delivery style.
**Residual Risk**: MEDIUM — tone adaptation requires accurate persona detection, which is v3+ territory.

### RISK 3: The "Too Confident About Not Knowing" Problem
**Risk**: A guide that's very confident about saying "I don't know" can sound arrogant. "I'm DESIGNED not to answer that" can read as "I'm too good for your question."
**Mitigation**: Every refusal-first explanation must include a PIVOT to what the guide CAN do. The confidence is about the alternative, not about the refusal. "I don't have that — here's what I do have" is confident. "I don't answer those questions — that's by design" is arrogant.
**Residual Risk**: LOW — the pivot requirement naturally prevents arrogance.

### RISK 4: Cultural Tone Mismatch
**Risk**: The "no apology" rule works in direct cultures (US, Northern Europe, Israel) but may read as cold or rude in high-context cultures (Japan, Korea) or warmth-oriented cultures (Latin America, Southern Europe).
**Mitigation**: The ban is on APOLOGETIC language, not on WARM language. "I don't have that, but let me show you something I think you'll enjoy" is warm without being apologetic. The framework allows warmth and engagement — it bans "sorry" and "unfortunately," not friendliness.
**Residual Risk**: MEDIUM — requires per-culture calibration of warmth level.

### RISK 5: FAQ Discoverability
**Risk**: Visitors who need the FAQ most (confused, frustrated) are least likely to find it.
**Mitigation**: The FAQ entries are not just for a FAQ page. They're source material for in-context explanations. When a visitor hits a refusal, the relevant FAQ content should be surfaceable via a "why?" tap or tooltip, not buried in a settings page.
**Residual Risk**: LOW — this is a UX design decision, not a language problem.

### RISK 6: Explanation Fatigue
**Risk**: If the system explains its philosophy too often or too thoroughly, visitors tune out. The 15th "I work from verified sources" is noise.
**Mitigation**: The onboarding explanation fires ONCE. Subsequent refusals should be SHORT (sentence-level) and pivot-focused. The system should never re-explain its philosophy mid-tour — that's what the onboarding was for.
**Residual Risk**: LOW — the Session Refusal Budget Framework already handles language evolution across the session.

---

## Part 7: Summary

### The Core Reframe

| Old Framing (apologetic) | New Framing (confident) |
|--------------------------|------------------------|
| "Sorry, I don't have that." | "That's not in the record. Here's what is:" |
| "Unfortunately, I'm limited." | "I cover the permanent collection in depth." |
| "Due to technical limitations..." | "I work from verified museum records." |
| "I can't answer that." | "That's outside my sources. The label will have it." |
| "We're still improving." | [Don't mention. Just be good at what you do.] |

### What This Framework Delivers

1. **Onboarding explanations**: 3 tiers matched to data availability, each leading with capability
2. **Artifact scan explanations**: 5 scenarios, each with actionable next steps and zero apology
3. **10 FAQ entries**: Direct, bolded answers followed by confident elaboration
4. **Banned language registry**: 30+ phrases explicitly prohibited, with replacements
5. **3 guiding principles**: Lead with capability, frame refusal as design, offer the next step
6. **30 persona-tested cycles**: Validated across age, culture, motivation, tech literacy, and adversarial postures

### The One-Sentence Philosophy

**A guide that tells you what it doesn't know is a guide you can trust when it tells you what it does.**

---

*End of User Trust Explainer Report*
