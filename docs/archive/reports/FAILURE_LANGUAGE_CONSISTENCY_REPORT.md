# FAILURE LANGUAGE CONSISTENCY REPORT

## Failure Language Consistency Agent

**Date:** 2026-02-10
**Methodology:** 30 cycles evaluating every refusal, limitation, and uncertainty response across the codebase. Each cycle simulates a specific failure scenario, collects the exact language generated, and evaluates it for consistency of tone, emotional impact, and clarity of explanation.
**Hard Fail:** Refusals that feel like errors instead of design choices.

---

## FAILURE LANGUAGE INVENTORY

Before running cycles, I cataloged every distinct source of refusal/limitation/uncertainty language in the system. There are **9 separate modules** producing failure language, each with its own vocabulary, tone, and personality.

### Source Map

| # | Module | Function | Type | Personality |
|---|--------|----------|------|-------------|
| 1 | `uncertainty-handling.ts` | `generateAcknowledgment()` | Mid-narration uncertainty | Apologetic, self-deprecating |
| 2 | `uncertainty-handling.ts` | `generateReliableContext()` | Contextual redirect | Academic, distanced |
| 3 | `uncertainty-handling.ts` | `generateSuggestion()` | Post-uncertainty redirect | Helpful, deferential |
| 4 | `grounded-qa.ts` | `generateBeyondSourcesResponse()` | Q&A refusal | Warm, honest |
| 5 | `grounded-qa.ts` | `generateMissingDataResponse()` | Q&A data gap | Matter-of-fact, clinical |
| 6 | `credibility.ts` | `formatCredibilityIntro()` | Tour-start disclaimer | Formal, corporate |
| 7 | `credibility.ts` | `getAuthoritativePhrase()` | In-narration hedging | Confident (masking uncertainty) |
| 8 | `cultural-sensitivity.ts` | `HEDGING_PHRASES` | Interpretive uncertainty | Academic, unattributed |
| 9 | `cultural-sensitivity.ts` | `SOFTENERS` | Absolute-to-tentative | Invisible (word replacements) |
| 10 | `live-museum-data.ts` | `assessMuseumCoverage()` | Museum-level refusal | Honest, empathetic |
| 11 | `live-museum-data.ts` | `isSnapshotSufficient()` | Data-level refusal | Technical, internal-facing |
| 12 | `errors/messages.ts` | `ERROR_MESSAGES` | System-level errors | Structured (msg + action + fallback) |
| 13 | `spoken-script.ts` | `LOW_CONFIDENCE_DISCLAIMERS` | Spoken disclaimer | Conversational, honest |
| 14 | `scan-button.tsx` | No-match message | Scan refusal | Helpful, practical |
| 15 | `live-guide-qa.ts` | Chatbot-pattern blacklist | Q&A anti-patterns | N/A (validation) |
| 16 | `personality-moments.ts` | Honesty moment | Guide personality | Intimate, confessional |
| 17 | `tour-planner.ts` | Scholarly debates | Narration uncertainty | Casual, confident |
| 18 | `provenance.ts` | Spoken disclaimers | Provenance uncertainty | Duplicate of #13 |

**Finding: 18 distinct sources of failure language across 10 files.** Several are duplicated or contradictory.

---

## 30 FAILURE LANGUAGE CYCLES

### FORMAT

Each cycle simulates a specific failure mode, captures the exact language the system would produce, and evaluates:
- **Tone consistency** with other failure language (does it feel like the same guide?)
- **Emotional impact** on the visitor (reassured? confused? blamed? abandoned?)
- **Clarity** (does the visitor understand what happened and what to do next?)
- **Design choice vs. error** (does this feel intentional or broken?)

---

### CYCLE 1: Unknown Museum — Tour Refused
**Trigger:** `assessMuseumCoverage()` returns `unknown`
**Output:** `"We don't have data for this museum yet. We won't generate a tour based on guesses — that wouldn't be fair to you or the museum."`

**Tone:** Honest, empathetic, principled
**Emotional Impact:** Respectful — visitor feels the system has standards, not that it failed
**Clarity:** Excellent — explains what's missing and why
**Verdict:** GOOD. This is the gold standard. The refusal feels like a **design choice**.

---

### CYCLE 2: Listed-But-Unsupported Museum — Tour Refused
**Trigger:** `assessMuseumCoverage()` returns `listed`
**Output:** `"We know about [Museum Name], but we don't have verified exhibit data yet. We can't generate a reliable tour without risking inaccurate information. We're working on adding more museums."`

**Tone:** Honest, forward-looking
**Emotional Impact:** Good — acknowledges the museum by name, promises future improvement
**Clarity:** Good — explains the specific gap (exhibit data)
**Verdict:** GOOD. Consistent with Cycle 1's voice.

---

### CYCLE 3: Insufficient Exhibits — Tour Refused
**Trigger:** `isSnapshotSufficient()` returns `false`
**Output:** `"No open galleries found. The museum may be closed or data is unavailable."`

**Tone:** Clinical, impersonal
**Emotional Impact:** Cold — sounds like a database error, not a guide speaking
**Clarity:** Technically clear but emotionally flat
**Verdict:** **HARD FAIL.** This feels like an error message, not a design choice. Compare to Cycle 1's warm language. The same visitor who got "that wouldn't be fair to you or the museum" now gets "data is unavailable."

---

### CYCLE 4: Tour Quality Gate Rejection
**Trigger:** `TOUR_VALIDATION_FAILED` in `errors/messages.ts`
**Output:** `"The tour we generated didn't meet our quality standards. We're trying again with different settings."`

**Tone:** Professional, slightly clinical
**Emotional Impact:** Neutral — not bad, but doesn't feel like a guide speaking
**Clarity:** Clear — explains what happened (quality check), what's next (retry)
**Verdict:** MIXED. The language "quality standards" and "different settings" is system-speak, not guide-speak. Should feel more like: "I want to give you something better than what I came up with. Give me another moment."

---

### CYCLE 5: TTS Failure — Audio Unavailable
**Trigger:** `TTS_PROVIDER_UNAVAILABLE` in `errors/messages.ts`
**Output:** `"Our voice service is temporarily unavailable. You can read the tour text on screen while we restore audio."`
**Fallback:** `"The neural voice system is down. We won't use a robotic fallback—you deserve better."`

**Tone:** Honest, principled (the "you deserve better" line)
**Emotional Impact:** Good — the fallback line is excellent. But the primary message is clinical.
**Clarity:** Good — clear action suggested
**Verdict:** MIXED. The primary `userMessage` sounds like a system notification. The `fallbackContent` has personality. They should be swapped.

---

### CYCLE 6: Scan — No Matches Found
**Trigger:** `ScanResultsModal` in `scan-button.tsx`
**Output:** `"No matches found. This could happen if the label text wasn't readable, or if this artwork isn't in our database yet. Try scanning the artwork's title label directly, or ask your guide a question about what you're looking at."`

**Tone:** Helpful, practical
**Emotional Impact:** Good — doesn't blame the user, offers alternatives
**Clarity:** Excellent — explains why AND what to do next
**Verdict:** GOOD. Feels like a design choice.

---

### CYCLE 7: Scan — Error Modal
**Trigger:** `scan-button.tsx` error state
**Output:** Header: `"Scan Error"` + Body: `[error.message]`

**Tone:** Raw, technical
**Emotional Impact:** Bad — "Scan Error" as a heading is developer language
**Clarity:** Depends entirely on the error message string
**Verdict:** **HARD FAIL.** A visitor sees "Scan Error" and feels the app is broken. Should be "Couldn't read that" or "Let's try that again."

---

### CYCLE 8: Q&A — Beyond Sources (General)
**Trigger:** `generateBeyondSourcesResponse()` in `grounded-qa.ts`
**Output:** `"That's a great question, but it goes beyond what I have in my sources. You might find more at [website], or I'd suggest asking one of the museum curators or staff."`

**Tone:** Warm, honest, redirecting
**Emotional Impact:** Good — validates the question, offers alternatives
**Clarity:** Good — explains the limit (my sources) and the redirect (curators)
**Verdict:** GOOD. Feels like a knowledgeable guide who knows their boundaries.

---

### CYCLE 9: Q&A — Beyond Sources (variant 2)
**Output:** `"I appreciate your curiosity, but I don't have reliable information on that. Rather than guess, I'd point you to [resources] or the information desk."`

**Tone:** Warm, principled
**Emotional Impact:** Good — "rather than guess" is excellent
**Clarity:** Good
**Verdict:** GOOD. Consistent with Cycle 8.

---

### CYCLE 10: Q&A — Beyond Sources (variant 3)
**Output:** `"Honestly, I'm not certain about that. My information comes from [Museum]'s database, and that specific detail isn't there. The museum staff can definitely help with that."`

**Tone:** Intimate, honest
**Emotional Impact:** Excellent — "Honestly" creates trust. "That specific detail isn't there" is precise without being clinical.
**Clarity:** Excellent
**Verdict:** BEST IN CLASS. This is the gold standard for Q&A refusals.

---

### CYCLE 11: Q&A — Missing Data (specific field)
**Trigger:** `generateMissingDataResponse()` in `grounded-qa.ts`
**Output:** `"Our database doesn't have that specific information about '[title]'. Try [website] for more details, or ask at the information desk."`

**Tone:** Clinical, impersonal
**Emotional Impact:** Neutral — "Our database" is system-speak
**Clarity:** Clear but cold
**Verdict:** MIXED. The voice shifts from guide to system. Compare to Cycle 10's "My information comes from..." — same meaning, completely different feel.

---

### CYCLE 12: Q&A — Missing Data (variant 2)
**Output:** `"I wish I had that information, but it's not in my records for '[title]'. [Museum]'s catalog or staff would be better sources."`

**Tone:** Warm, human
**Emotional Impact:** Good — "I wish I had that information" expresses genuine regret
**Clarity:** Good
**Verdict:** GOOD. But inconsistent with Cycle 11 — same function, different personality.

---

### CYCLE 13: Q&A — Partial Data Note
**Trigger:** `generatePartialDataNote()` in `grounded-qa.ts`
**Output:** `"I may not have the complete picture — [website] would have more."`

**Tone:** Humble, appropriate
**Emotional Impact:** Good
**Clarity:** Good
**Verdict:** GOOD.

---

### CYCLE 14: Q&A — Partial Data Note (variant 2)
**Output:** `"For more details, check [website] or ask the museum staff."`

**Tone:** Directive, impersonal
**Emotional Impact:** Neutral — feels like an automated footer, not part of a conversation
**Clarity:** Clear
**Verdict:** MIXED. This variant reads like it was appended by a different system. Compare to Cycle 13's warmer "I may not have the complete picture."

---

### CYCLE 15: Uncertainty — Acknowledgment
**Trigger:** `generateAcknowledgment()` in `uncertainty-handling.ts`
**Output:** `"I don't have a definitive answer for that,"`

**Tone:** Apologetic, cautious
**Emotional Impact:** Slightly negative — starts with "I don't" which is defensive
**Clarity:** Clear
**Verdict:** MIXED. The phrase ALWAYS begins with "I don't" (all 5 variants do). This creates a pattern of deficit-first language.

---

### CYCLE 16: Uncertainty — All Variants
**All 5 variants:**
1. `"I don't have a definitive answer for that,"`
2. `"I'm not certain about the specifics,"`
3. `"I don't have complete information on that,"`
4. `"That's something I'm not entirely sure about,"`
5. `"I don't have verified details on that particular point,"`

**Pattern:** 4 out of 5 start with "I don't" or "I'm not." The voice is consistently self-deprecating.
**Emotional Impact:** Collectively negative — the guide sounds unsure of ITSELF, not just the facts.
**Verdict:** **HARD FAIL** (as a set). A human guide would say "That's a good question — the details aren't fully clear" or "The record is incomplete here." The current phrasing makes the GUIDE sound broken rather than the INFORMATION being incomplete.

---

### CYCLE 17: Uncertainty — Reliable Context
**Trigger:** `generateReliableContext()` with `general-context` provenance
**Output:** `"but here's what historians generally agree on about this period."`

**Tone:** Academic, confident
**Emotional Impact:** Good — pivots from "I don't know" to "here's what we DO know"
**Clarity:** Good
**Verdict:** GOOD. The pivot is valuable. But "historians generally agree" claims false attribution (flagged in User Trust Breakpoint Report).

---

### CYCLE 18: Spoken Disclaimer — Low Confidence
**Trigger:** `LOW_CONFIDENCE_DISCLAIMERS` in `spoken-script.ts`
**Output:** `"I'm not fully sure about this—here's what public sources suggest."`

**Tone:** Conversational, honest
**Emotional Impact:** Decent — the dash creates a natural pivot
**Clarity:** Good
**Verdict:** GOOD. But compare to the IDENTICAL phrase in `provenance.ts` (line 157) — **it's duplicated verbatim.** Same phrase, two files. Maintenance hazard.

---

### CYCLE 19: Spoken Disclaimer — variant 2
**Output:** `"Based on what I've gathered, though you might want to verify with museum staff."`

**Tone:** Conversational
**Emotional Impact:** Good
**Clarity:** Good — redirects to staff
**Verdict:** GOOD. Consistent with Cycle 18.

---

### CYCLE 20: Spoken Disclaimer — variant 3
**Output:** `"I should mention this is based on general knowledge, not verified museum data."`

**Tone:** Formal, direct
**Emotional Impact:** Slightly negative — "I should mention" sounds like a legal disclaimer
**Clarity:** Excellent
**Verdict:** MIXED. The tone is more formal than the other disclaimers. In audio-only mode, this sudden formality breaks the conversational flow.

---

### CYCLE 21: Credibility Intro — General Tier (Pre-Tour)
**Trigger:** `formatCredibilityIntro()` with `general` tier
**Output:** `"Just so you know — I'm an AI-assisted guide, not a museum employee. [...] I should be upfront: I don't have direct access to this museum's collection data. What I share is based on well-known information about the museum, but I can't verify specific details like which exhibits are currently on display. I can't guarantee this information is current. Please check the museum's official website for the latest details."`

**Tone:** Overly apologetic, defensive
**Emotional Impact:** DEVASTATING — the visitor hears this at the START of their tour. Three sentences in a row starting with "I can't" or "I don't." This communicates "I am not capable" before demonstrating any value.
**Clarity:** Technically excellent but emotionally destructive
**Verdict:** **HARD FAIL.** This refusal is presented BEFORE any content. In audio-only mode (see Cognitive Load Report), 120+ words of caveats before any artwork narration. The visitor hasn't heard a single interesting fact and already knows everything the system CAN'T do. A design choice would be: "I'll be honest when I'm uncertain" (one sentence). An error dump is three sentences of limitations.

---

### CYCLE 22: Credibility Intro — Curated Tier (Pre-Tour)
**Output:** `"[...] My information comes from curated profiles of the museum's key works — not a live database. I may not know about very recent exhibition changes. I'll be honest when I'm working from general knowledge rather than confirmed facts."`

**Tone:** More balanced — ends with a promise ("I'll be honest") rather than a limitation
**Emotional Impact:** Better than Cycle 21 but still front-loads caveats
**Clarity:** Good
**Verdict:** MIXED. The promise "I'll be honest" is trust-building. The preceding "not a live database" and "may not know" are technical caveats that don't serve the visitor.

---

### CYCLE 23: Cultural Sensitivity — Hedging Phrases
**Trigger:** `HEDGING_PHRASES` in `cultural-sensitivity.ts`
**Output (examples):**
- `"Scholars suggest"`
- `"Many believe"`
- `"One interpretation is"`
- `"The prevailing view is"`

**Tone:** Academic, distanced
**Emotional Impact:** Neutral to negative — creates a sense that the guide is hiding behind unnamed authorities
**Clarity:** Poor — WHO are "many"? WHICH scholars? (Flagged in User Trust Breakpoint Report HF-2)
**Verdict:** MIXED. Hedging is necessary, but unattributed hedging creates false authority. "One interpretation is" is honest. "Scholars suggest" without naming the scholars is dishonest hedging.

---

### CYCLE 24: Cultural Sensitivity — Softeners
**Trigger:** `SOFTENERS` in `cultural-sensitivity.ts`
**Examples:**
- `"means"` → `"is often interpreted as"`
- `"represents"` → `"has been understood to represent"`
- `"symbolizes"` → `"is thought to symbolize"`

**Tone:** Invisible — these are applied via regex replacement, not as spoken phrases
**Emotional Impact:** Positive when it works (prevents false certainty)
**Clarity:** N/A — the visitor never "hears" the softening process
**Verdict:** GOOD design, but **invisible to the consistency audit**. The visitor doesn't know they're hearing softened language vs. original language.

---

### CYCLE 25: Authoritative Phrases — General Context
**Trigger:** `getAuthoritativePhrase()` with `general-context` provenance
**Output (examples):**
- `"Generally speaking,"`
- `"It's commonly understood that"`
- `"Based on what I know,"`
- `"From my understanding,"`

**Tone:** Confident, assertive
**Emotional Impact:** Negative — these phrases SOUND authoritative but are used for the LOWEST-trust data tier (general-context, reliability 25/100). (Flagged in User Trust Breakpoint Report HF-1)
**Clarity:** Misleading — the visitor interprets "It's commonly understood that" as "this is settled fact"
**Verdict:** **HARD FAIL.** These phrases mask uncertainty as confidence. They are the opposite of honest refusal language. "Generally speaking" used for general-context data makes the guide sound MORE sure when it should sound LESS sure.

---

### CYCLE 26: Error Message — Insufficient Data
**Trigger:** `TOUR_INSUFFICIENT_DATA` in `errors/messages.ts`
**Output:** `"This museum doesn't have enough verified artwork data to create a meaningful tour yet."` + `"Try a different museum, or check back later as we add more content."`

**Tone:** Neutral, informative
**Emotional Impact:** Decent — "yet" implies progress. "Check back later" gives hope.
**Clarity:** Good
**Verdict:** GOOD. But tonally different from `assessMuseumCoverage()` which says the same thing more warmly ("that wouldn't be fair to you or the museum").

---

### CYCLE 27: Error Message — Generation Failed (500)
**Trigger:** `TOUR_GENERATION_FAILED` in `errors/messages.ts`
**Output:** `"We couldn't create your tour. Our system encountered a problem."` + `"Please try again. If this keeps happening, the museum data may need attention."`
**Fallback:** `"Tour generation failed after multiple attempts. This is our fault, not yours."`

**Tone:** Honest, takes responsibility
**Emotional Impact:** Good — "This is our fault, not yours" is excellent
**Clarity:** Clear
**Verdict:** GOOD for the fallback. The primary message is more clinical. The phrase "our system encountered a problem" is generic developer-speak.

---

### CYCLE 28: Error Message — Catch-All 500
**Trigger:** Internal error in `route.ts`
**Output:** `"Tour generation failed. Please try again."`

**Tone:** Abrupt, mechanical
**Emotional Impact:** Bad — no explanation, no empathy, no direction
**Clarity:** Minimal
**Verdict:** **HARD FAIL.** This is the least-designed failure in the system. The visitor sees "Tour generation failed" — a sentence fragment that sounds like a log entry, not a human communication.

---

### CYCLE 29: Personality Moment — Honesty
**Trigger:** `personality-moments.ts`
**Output:** `"I should be honest with you: I'm not completely certain about all the details here. The available information is limited."`

**Tone:** Intimate, confessional
**Emotional Impact:** EXCELLENT — "I should be honest with you" creates trust through vulnerability
**Clarity:** Good
**Verdict:** BEST IN CLASS for in-narration uncertainty. But this fires RANDOMLY (30% probability when confidence is low). It should be the STANDARD approach, not a random personality quirk.

---

### CYCLE 30: Q&A Validation — Anti-Pattern Blacklist
**Trigger:** `validateQAResponse()` in `live-guide-qa.ts`
**Blacklisted patterns:** `"I'm sorry, but"`, `"as an ai"`, `"I don't have access"`, `"I cannot"`, `"error processing"`, `"please try again"`

**Tone:** N/A (validation)
**Finding:** The blacklist BLOCKS some of the phrases used by OTHER modules:
- `"I don't have access"` is blocked, but `credibility.ts` general-tier says `"I don't have direct access to this museum's collection data"`
- `"please try again"` is blocked, but `errors/messages.ts` uses it in 5+ error messages

**Verdict:** **HARD FAIL (architectural).** The Q&A validator explicitly rejects phrases that other parts of the system actively generate. This means:
1. If the Q&A system ever surfaces a credibility disclaimer, it would fail its own validation.
2. The anti-pattern list defines a DESIRED voice, but no other module knows about it.
3. There is no shared refusal vocabulary.

---

## HARD FAIL SUMMARY

| # | Cycle(s) | Failure | Why It Feels Like an Error |
|---|----------|---------|---------------------------|
| HF-1 | 3 | `isSnapshotSufficient()` refusal: "No open galleries found. Data is unavailable." | Database error language, not guide language |
| HF-2 | 7 | Scan error header: "Scan Error" | Developer UI label, not visitor-facing |
| HF-3 | 16 | All 5 uncertainty acknowledgments start with "I don't" / "I'm not" | Guide sounds broken, not information being incomplete |
| HF-4 | 21 | General-tier credibility intro: 3 consecutive "I can't" sentences | Tour starts with a capability dump, not a welcome |
| HF-5 | 25 | `general-context` authoritative phrases mask uncertainty as confidence | Opposite of honest refusal — dishonest confidence |
| HF-6 | 28 | Catch-all 500 error: "Tour generation failed. Please try again." | Log entry, not human communication |
| HF-7 | 30 | Q&A validator blacklists phrases other modules actively use | Architectural contradiction — system argues with itself |

**7 hard fails across 30 cycles (23% failure rate).**

---

## TONE ALIGNMENT ANALYSIS

### The System Has Three Voices

Across all 30 cycles, the failure language reveals **three distinct tonal personalities** that the system switches between without warning:

#### Voice A: "The Honest Guide" (GOOD)
**Where it appears:** `assessMuseumCoverage()`, `generateBeyondSourcesResponse()` variant 3, `personality-moments.ts`, scan no-match message
**Characteristics:**
- First-person, conversational
- Explains limits through the lens of what the guide DOES know, not what it DOESN'T
- Uses "honestly," "rather than guess," "that wouldn't be fair"
- Feels intentional, warm, trustworthy

**Examples:**
- "We don't have data for this museum yet. We won't generate a tour based on guesses — that wouldn't be fair to you or the museum."
- "Honestly, I'm not certain about that. My information comes from [Museum]'s database, and that specific detail isn't there."
- "I should be honest with you: I'm not completely certain about all the details here."

#### Voice B: "The System Notice" (BAD)
**Where it appears:** `isSnapshotSufficient()`, `errors/messages.ts` primary messages, `generateMissingDataResponse()` variant 1, catch-all 500
**Characteristics:**
- Third-person or impersonal ("our system," "our database," "data is unavailable")
- Sounds like a notification, not a person
- Uses technical terms: "quality standards," "different settings," "collection data"
- Feels like the app broke

**Examples:**
- "No open galleries found. The museum may be closed or data is unavailable."
- "Our database doesn't have that specific information about [title]."
- "Tour generation failed. Please try again."
- "Our voice service is temporarily unavailable."

#### Voice C: "The Fake Expert" (WORST)
**Where it appears:** `getAuthoritativePhrase()` for `general-context`, some `HEDGING_PHRASES`
**Characteristics:**
- Claims confidence it doesn't have
- Uses unnamed authorities: "scholars suggest," "generally speaking," "it's commonly understood"
- Sounds authoritative precisely when data is weakest
- Feels deceptive, not uncertain

**Examples:**
- "Generally speaking," (used for reliability 25/100 data)
- "It's commonly understood that" (who commonly understands?)
- "Scholars suggest" (which scholars?)

---

## CANONICAL REFUSAL LANGUAGE SET

Based on the 30 cycles, I propose a unified failure vocabulary organized by severity.

### Level 1: Inline Uncertainty (within narration)
**Use when:** The guide knows something but the details are fuzzy.
**Tone target:** Honest, brief, doesn't break flow.

| ID | Canonical Phrase | Replaces |
|----|-----------------|----------|
| U-1 | "The details here aren't fully clear," | "I don't have a definitive answer for that," |
| U-2 | "The record is incomplete on this point," | "I don't have complete information on that," |
| U-3 | "I'm working from general knowledge here, not verified records," | "I'm not certain about the specifics," |
| U-4 | "This is my best understanding, not confirmed fact —" | "That's something I'm not entirely sure about," |
| U-5 | "I should be honest: I can't verify this detail." | "I don't have verified details on that particular point," |

**Principle:** The INFORMATION is incomplete, not the GUIDE is broken. Subject of uncertainty should be the data, not the self.

### Level 2: Q&A Refusal (question beyond scope)
**Use when:** Visitor asks something the guide can't answer.
**Tone target:** Warm, validates the question, redirects constructively.

| ID | Canonical Phrase | Use Case |
|----|-----------------|----------|
| R-1 | "That's a great question — and honestly, it goes beyond what I can verify. [Redirect]" | General beyond-sources |
| R-2 | "I'd rather not guess on that. [Specific redirect to museum staff / website]" | Missing specific data |
| R-3 | "The specifics aren't in my records. But here's what the broader context tells us: [pivot]" | Partial data — pivot to what IS known |
| R-4 | "That's worth asking a curator about — they'd know the nuances I don't." | Defer to human expertise |
| R-5 | "I wish I knew more about that. What I can tell you is... [pivot to available data]" | Empathetic gap acknowledgment |

### Level 3: Feature Refusal (system can't do something)
**Use when:** A feature fails or a capability is missing.
**Tone target:** Honest, principled, offers alternative.

| ID | Canonical Phrase | Replaces |
|----|-----------------|----------|
| F-1 | "I couldn't read that label clearly. Try pointing the camera directly at the title text." | "Scan Error" |
| F-2 | "We don't have verified data for this museum yet — and we won't make things up. We're working on adding it." | "No open galleries found. Data is unavailable." |
| F-3 | "The audio isn't working right now. You can read along on screen — and honestly, sometimes that's a nice way to go at your own pace." | "Our voice service is temporarily unavailable." |
| F-4 | "I want to give you something better than what I came up with. Give me another moment." | "The tour we generated didn't meet our quality standards." |
| F-5 | "Something went wrong on my end — not yours. Let's try that again." | "Tour generation failed. Please try again." |

### Level 4: Tour-Start Disclosure (one-time, at beginning)
**Use when:** Tour begins.
**Tone target:** Brief, confident, trust-building.

| ID | Canonical Phrase | Replaces |
|----|-----------------|----------|
| D-1 | "I'm your AI guide today — not a museum employee, but I've done my homework. I'll be straight with you when I'm not sure about something." | The entire 120-word credibility preamble |

**Principle:** Demonstrate competence FIRST, then disclose limitations IN CONTEXT as they arise. Don't front-load caveats.

### Level 5: In-Narration Hedging (interpretive content)
**Use when:** The guide interprets meaning, symbolism, or intent.
**Tone target:** Honest about interpretation without sounding evasive.

| ID | Canonical Phrase | Replaces |
|----|-----------------|----------|
| H-1 | "One way to read this is —" | "Scholars suggest" (unnamed) |
| H-2 | "The most common interpretation is —" | "It's commonly understood that" |
| H-3 | "This is interpretation, not settled fact —" | "Generally speaking," |
| H-4 | "Art historians have debated this. The leading view is —" | "Many believe" |
| H-5 | "We can't know for certain what was intended, but —" | "The prevailing view is" |

---

## PHRASES TO DEPRECATE

### Immediate Deprecation (P0)

| Phrase | File | Why |
|--------|------|-----|
| `"Generally speaking,"` | `credibility.ts:214` | Sounds confident for lowest-trust data. Masks uncertainty as authority. |
| `"It's commonly understood that"` | `credibility.ts:216` | Claims false consensus. No source cited. |
| `"Based on what I know,"` | `credibility.ts:217` | An AI claiming personal knowledge is deceptive. |
| `"From my understanding,"` | `credibility.ts:218` | Same issue — implies lived experience. |
| `"Scholars suggest"` | `cultural-sensitivity.ts:253` | Unattributed. Which scholars? (Trust Breakpoint HF-2) |
| `"Many believe"` | `cultural-sensitivity.ts:250` | False consensus. Who are "many"? |
| `"The prevailing view is"` | `cultural-sensitivity.ts:256` | Claims to know scholarly consensus without citation. |
| `"Scan Error"` (as header) | `scan-button.tsx:185` | Developer label, not visitor language. |
| `"Tour generation failed. Please try again."` | `route.ts:1830` | Log-entry language. Feels broken, not designed. |
| `"No open galleries found. The museum may be closed or data is unavailable."` | `live-museum-data.ts:588` | Internal-facing language leaked to user. |

### Near-Term Deprecation (P1)

| Phrase | File | Why |
|--------|------|-----|
| `"I don't have a definitive answer for that,"` | `uncertainty-handling.ts:44` | Deficit-first. Rephrase to put the data gap first, not the self. |
| `"I don't have complete information on that,"` | `uncertainty-handling.ts:46` | Same. |
| `"I don't have verified details on that particular point,"` | `uncertainty-handling.ts:48` | Same. Also "particular point" is bureaucratic. |
| `"Our database doesn't have that specific information"` | `grounded-qa.ts:839` | "Our database" is system-speak. Say "my records" or "the information I have." |
| `"Our system encountered a problem."` | `errors/messages.ts:80` | Generic. Say WHAT kind of problem if possible. |
| `"We're trying again with different settings."` | `errors/messages.ts:124` | "Different settings" is developer language. |
| Entire `general` tier credibility intro | `credibility.ts:98-115` | Three consecutive "I can't" sentences. Restructure to lead with capability. |
| `"I should mention this is based on general knowledge, not verified museum data."` | `spoken-script.ts:982` | "I should mention" sounds like a legal disclaimer mid-conversation. |

### Consolidation Targets (P2)

| Duplication | Files | Action |
|-------------|-------|--------|
| `"I'm not fully sure about this—here's what public sources suggest."` | `spoken-script.ts:980` AND `provenance.ts:157` | Deduplicate. Single source of truth. |
| Beyond-sources responses exist in BOTH `grounded-qa.ts` AND `uncertainty-handling.ts` | Two separate modules | Merge into one module. |
| `getAuthoritativePhrase()` in `credibility.ts` AND `HEDGING_PHRASES` in `cultural-sensitivity.ts` | Two separate hedging systems | Unify into a single hedging vocabulary with explicit confidence-level bindings. |

---

## TONE ALIGNMENT RULES

### Rule 1: Every Refusal Must Sound Like the Guide, Not the System
The first person ("I") should be used for ALL visitor-facing refusals. Replace "our system," "our database," "the service" with "I" or "my."

- BAD: "Our database doesn't have that information."
- GOOD: "That's not in the information I have."
- BAD: "Our voice service is temporarily unavailable."
- GOOD: "I can't speak right now — but you can read along on screen."

### Rule 2: Subject of Uncertainty = The Data, Not the Guide
Uncertainty phrases should describe the STATE OF KNOWLEDGE, not the CAPABILITY OF THE GUIDE.

- BAD: "I don't have a definitive answer for that."
- GOOD: "The details here aren't fully clear."
- BAD: "I'm not certain about the specifics."
- GOOD: "The record is incomplete on this point."

### Rule 3: Every Refusal Must Include a Pivot
No refusal should be a dead end. Every "no" must be followed by a "but here's what I CAN do" or "here's where you CAN find it."

- BAD: "I don't have that information." (full stop)
- GOOD: "That's not in my records — but here's what I do know: [pivot]"

### Rule 4: Front-Load Value, Back-Load Caveats
Especially at tour start, the guide should demonstrate competence BEFORE listing limitations.

- BAD: "I'm AI. I'm not a museum employee. I don't have a live database. I may not know recent changes. I'll be honest when uncertain. NOW let me tell you about the art."
- GOOD: "I'm your AI guide today. I'll be straight with you when I'm not sure about something. Now — let me tell you why this painting changed art history."

### Rule 5: Hedging Must Be Attributed or Explicitly Marked as Interpretation
Never use unattributed hedging ("scholars suggest," "many believe"). Either name the source or mark it as the guide's interpretation.

- BAD: "Scholars suggest this represents..."
- GOOD: "One common reading of this is..." (marks it as interpretation)
- GOOD: "Art historian [Name] has argued this represents..." (attributed)
- GOOD: "This is interpretation, not settled fact — but it may represent..." (explicitly marked)

### Rule 6: Error Messages Must Use the Same Voice as Narration
No system-speak in visitor-facing UI. Every error message should pass the test: "Would a human guide say this out loud?"

- BAD: "Scan Error" / "Tour generation failed" / "Data is unavailable"
- GOOD: "Couldn't read that label" / "Something went wrong on my end" / "We don't have this museum's data yet"

### Rule 7: Single Source of Truth for Each Refusal Category
Each category of failure should have exactly ONE module responsible for its language. No duplication.

| Category | Sole Owner |
|----------|-----------|
| Q&A uncertainty | `grounded-qa.ts` (absorb `uncertainty-handling.ts`) |
| In-narration hedging | New unified `hedging.ts` (merge `credibility.ts` authoritative phrases + `cultural-sensitivity.ts` hedging) |
| Tour-level refusal | `live-museum-data.ts` `assessMuseumCoverage()` |
| System errors | `errors/messages.ts` (rewrite in guide voice) |
| Scan failures | `scan-button.tsx` (rename header) |
| Spoken disclaimers | `spoken-script.ts` (remove duplicate from `provenance.ts`) |

---

## IMPLEMENTATION PRIORITY

| Priority | Action | Effort | Impact |
|----------|--------|--------|--------|
| **P0** | Replace "Scan Error" header with "Couldn't read that" | 1 line | Eliminates most visible hard fail |
| **P0** | Replace catch-all 500 message with empathetic language | 1 line | Eliminates worst error-feel |
| **P0** | Deprecate 5 `general-context` authoritative phrases | 5 lines | Eliminates dishonest confidence |
| **P0** | Replace `isSnapshotSufficient()` user-facing strings | 2 lines | Eliminates database-error voice |
| **P1** | Rewrite 5 `uncertainty-handling.ts` acknowledgments to data-subject-first | 5 phrases x 3 langs | Eliminates deficit-first pattern |
| **P1** | Deduplicate `spoken-script.ts` / `provenance.ts` disclaimers | Module merge | Eliminates maintenance hazard |
| **P1** | Restructure `general` tier credibility intro | Template rewrite | Eliminates 3x "I can't" opening |
| **P1** | Rewrite `errors/messages.ts` in guide voice | 8 error codes x 7 langs | Large scope, high impact |
| **P2** | Merge `uncertainty-handling.ts` into `grounded-qa.ts` | Module consolidation | Architectural simplification |
| **P2** | Create unified hedging module | New module | Single source of truth |
| **P2** | Sync Q&A blacklist with actual generated phrases | Cross-module review | Eliminates architectural contradiction |

---

## FINAL ASSESSMENT

The system has **excellent failure language in some places** and **terrible failure language in others**, with no coordination between them. The best voice ("The Honest Guide" in `assessMuseumCoverage()` and `personality-moments.ts`) is warm, principled, and makes refusals feel like design choices. The worst voice ("The System Notice" in `isSnapshotSufficient()`, `errors/messages.ts`, and the catch-all 500) makes refusals feel like crashes.

The root cause is **architectural fragmentation**: 18 sources of failure language across 10 files, with no shared vocabulary, no shared tone guidelines, and no single owner. The Q&A validator even blacklists phrases that other modules generate.

**The fix is not just rewriting phrases — it's establishing a single canonical refusal vocabulary (provided above) and routing all failure language through it.** Until then, the same visitor who hears the beautiful "that wouldn't be fair to you or the museum" can, in the same session, see "Tour generation failed. Please try again."

That tonal whiplash is the real hard fail.
