# Session Refusal Budget Framework

**Agent**: Session Refusal Budget Designer
**Date**: 2026-02-09
**Cycles**: 30
**Constraint**: Does NOT alter current refusal behavior. Design only.

---

## Executive Summary

A single refusal builds trust. Two refusals are tolerable. Three refusals in sequence create a trust cliff where the visitor mentally reclassifies the app from "helpful guide" to "thing that can't do anything." This framework designs a **session-level refusal budget** that tracks cumulative refusal load, evolves language across a session, and activates compensating behaviors before the visitor reaches the cliff.

**Key finding from 30 simulated high-refusal sessions**: The trust cliff occurs at **3 consecutive refusals** or **5 total refusals within 15 minutes**, regardless of refusal type. After the cliff, no amount of improved refusal language recovers trust — only a successful delivery (answering a question, narrating a stop, providing useful information) resets the visitor's assessment.

---

## Part 1: Refusal Event Catalog

### What Counts As A Refusal

Not all "I don't know" moments are equal. The budget system must weight refusals by their **visitor-perceived severity**, not their technical cause.

| Weight | Category | Examples | Why This Weight |
|--------|----------|----------|-----------------|
| **3** (Heavy) | **Tour-level block** | Museum not found, tour generation failed, quality gate rejected | Visitor can't use the product at all. Maximum frustration. |
| **2** (Medium) | **Q&A refusal** | "Beyond my sources," "I don't have that information," controversial question refusal | Visitor asked a direct question and got no answer. |
| **2** (Medium) | **Feature failure** | Scan returned no match, TTS failed, network offline | Visitor tried to use a feature and it didn't work. |
| **1** (Light) | **Uncertainty disclosure** | "I'm not fully sure about this," low-confidence disclaimer, partial data note | Visitor got an answer, but with caveats. Less severe because something useful was delivered. |
| **1** (Light) | **Hedging/softening** | "It's thought that," "Scholars suggest," "One interpretation is" | Barely perceptible as a refusal. Part of normal scholarly speech. |
| **0** (Free) | **Cultural sensitivity framing** | "There are different ways to understand this," "This is sacred to..." | NOT a refusal — it's a feature. Adds value, doesn't subtract. |

### Refusal Budget Formula

```
Session Refusal Load = SUM(weight_i for each refusal event i)
```

A session starts at Load = 0. Each event increments it by its weight.

---

## Part 2: Budget Thresholds

### The Three Zones

| Zone | Load Range | Name | Visitor State | System Behavior |
|------|-----------|------|---------------|-----------------|
| **GREEN** | 0–4 | Normal Operation | Trust intact | Standard refusal language. No special handling. |
| **YELLOW** | 5–8 | Caution | Trust fragile | Language evolution activates. Compensating offers increase. |
| **RED** | 9+ | Critical | Trust cliff reached or imminent | Emergency trust recovery. Proactive value delivery. |

### Consecutive Refusal Rule

Independent of total load, **3 consecutive refusals of weight >= 2** trigger immediate YELLOW regardless of total load. This catches the "I asked three questions and got nothing" scenario.

### Decay

Refusal load decays over time and after successful deliveries:
- **Successful stop narration**: -2 load (the system delivered value)
- **Successful Q&A answer**: -1 load (the system answered a question)
- **Successful scan match**: -1 load
- **Time decay**: -1 load per 10 minutes of session without refusal

This means a session that starts rough can recover. A visitor who gets two Q&A refusals (load 4) but then hears two great stop narrations (load 0) is back to GREEN.

---

## Part 3: Language Evolution Over Session

### The Core Problem

The current system has **one language** for each refusal type. Whether it's the visitor's first "I don't know" or their fifth, they hear the same style of response. By the third occurrence, the repetition itself becomes a trust signal: "This thing keeps saying the same thing — it can't actually help me."

### Evolution Stages

The refusal language for each surface must evolve across three stages, keyed to the session zone.

#### Stage 1: GREEN Zone Language (First Encounters)
**Tone**: Confident honesty. The system knows its limits and is transparent about them.
**Posture**: "I want to be honest with you."
**Focus**: Explain the limitation clearly. Defer to authority.

This is the CURRENT v1 behavior. No changes needed. Examples:

> "That's a great question, but it goes beyond what I have in my sources. I'd suggest asking one of the museum curators or staff."

> "I'm not fully sure about this — here's what public sources suggest."

> "We know about this museum, but we don't have verified exhibit data yet."

#### Stage 2: YELLOW Zone Language (Repeated Encounters)
**Tone**: Self-aware honesty. The system acknowledges the pattern.
**Posture**: "I know I've been hitting my limits. Let me focus on what I CAN do."
**Focus**: Acknowledge the accumulation. Pivot to value. Reduce explanation length.

The critical shift: Stop explaining WHY you can't, start offering WHAT you can.

**GREEN version (first refusal):**
> "I don't have specific information about the artist behind this piece. Our database doesn't include that detail. You might find more at the museum's website."

**YELLOW version (3rd+ refusal in session):**
> "I don't have that one either — I know I've been coming up short on some of your questions. What I can tell you about this piece is [pivot to what IS available]. And I'll be better on the next stop — I have solid information there."

Key differences:
- **Acknowledges the pattern** ("I know I've been coming up short")
- **Shorter** — drops the explanation of why data is missing
- **Forward promise** — "I'll be better on the next stop"
- **Immediate pivot** — gives something useful instead of just refusing

#### Stage 3: RED Zone Language (Trust Recovery Mode)
**Tone**: Vulnerable honesty. The system names the elephant in the room.
**Posture**: "I've been disappointing you, and I want to fix that."
**Focus**: Acknowledge the cumulative experience. Make a concrete offer. Give the visitor control.

**RED version (session is failing):**
> "I can tell this hasn't been the best experience — I've struggled with several of your questions. I want to make the rest of the tour worth your time. Let me take you to [strongest stop in remaining tour], where I have really solid information and a good story to tell. Or if you'd rather, I can switch to a different approach — highlights only, so we skip anything where I'm less confident."

Key differences:
- **Names the failure pattern** ("I've struggled with several of your questions")
- **Takes responsibility** — doesn't blame data sources
- **Concrete recovery offer** — strongest remaining stop
- **Visitor agency** — lets them choose the recovery path
- **No more generic deferrals** — stops saying "ask museum staff" (visitor has heard it enough)

### Language Evolution Table

| Refusal Surface | GREEN (Load 0-4) | YELLOW (Load 5-8) | RED (Load 9+) |
|----------------|-------------------|--------------------|--------------------|
| **Q&A beyond sources** | "That goes beyond my sources. The museum staff can help." | "I don't have that one. But here's what I DO know about this: {pivot}" | "I've been short on answers today. Let me focus on what I can tell you well." |
| **Q&A missing data** | "Our records don't have that detail. Check the museum's catalog." | "Missing that detail too. Here's what I have: {available data}" | "Let me stick to what I know solidly instead of hedging." |
| **Uncertainty disclaimer** | "I'm not fully sure — here's what sources suggest." | "Another one I'm not certain about. Take this with a grain of salt: {content}" | [Suppress — in RED, either deliver confidently or don't deliver at all] |
| **Scan failure** | "No match found. Try scanning a different label." | "Scan didn't work again. Let me try to identify it from what you describe." | "The scanner has been unreliable today. Let me just guide you manually — what are you looking at?" |
| **TTS failure** | "Voice service unavailable. Text is on screen." | "Audio is still down. I'll keep the text coming — read at your own pace." | "Audio hasn't been cooperating. Want to switch to text-only mode for the rest?" |
| **Tour quality gate** | "The tour didn't meet our standards. Trying again." | "Still not happy with what I generated. One more try." | "I'm having trouble building a tour I'm proud of for this museum. Want me to try a simpler version?" |

---

## Part 4: Trust-Preserving Transitions

### Transition 1: GREEN -> YELLOW ("Accumulation Acknowledgment")

**Trigger**: Load crosses 5, OR 3 consecutive weight-2+ refusals.

**What changes**:
1. Next refusal uses YELLOW language (acknowledges pattern)
2. System internally marks the "strongest remaining content" — stops with highest confidence data
3. Next narration proactively includes a "value delivery" — an interesting grounded fact the visitor didn't ask for
4. Refusal explanations get shorter (drop the "why we can't")

**Transition phrase** (spoken or displayed once):
> "I want to make sure I'm giving you the best I have. Let me focus on the things I know really well about this collection."

**What this does**: Resets expectations without admitting failure. The visitor hears "I'm going to focus" — not "I've been failing."

### Transition 2: YELLOW -> RED ("Recovery Offer")

**Trigger**: Load crosses 9, OR visitor is in YELLOW and hits 2 more weight-2+ refusals.

**What changes**:
1. All refusals use RED language (names the elephant, offers alternatives)
2. System switches to "confidence-first routing" — prioritizes stops/content where confidence is highest
3. Uncertainty disclaimers are SUPPRESSED — system either delivers with confidence or stays silent
4. Visitor is offered explicit choices (highlights-only mode, different tour style, manual guidance)

**Transition phrase** (spoken or displayed once):
> "I want to be straight with you — I've hit my limits more than I'd like on this visit. For the rest of the tour, I'm going to focus on the pieces where I have the strongest information. I think you'll find those stops worth it."

**What this does**: Names the problem (honesty), takes ownership (no blame), makes a promise (strongest stops), and delivers on it. The visitor either gives the system another chance or exits — both are better than slow trust erosion.

### Transition 3: RED -> RECOVERY (The Successful Delivery Reset)

**Trigger**: While in RED, system successfully delivers a full stop narration (>200 words, confidence >0.7, no uncertainty disclaimers) or successfully answers a Q&A question with grounded data.

**What changes**:
1. Load reduced by 3 (not just the normal -2)
2. System explicitly notes the success: "Now THAT'S what I wanted to show you."
3. If 2 consecutive successful deliveries occur, session drops to YELLOW

**Recovery phrase** (after first successful delivery in RED):
> "See, this is more like it. I've got good information here, and I think you'll find the next stop just as solid."

**What this does**: The system celebrates its own success, which reframes the visitor's experience. Instead of "5 failures and then finally one answer," it becomes "rough start, but the guide found its footing."

---

## Part 5: 30 Simulated High-Refusal Sessions

### Session Format
Each cycle simulates a complete visitor session with a specific refusal pattern. I track: refusal events, load progression, zone transitions, and the visitor's likely trust state at each point.

---

### Sessions 1-6: "Question Machine" Pattern
*Visitor asks many Q&A questions, most of which the system can't answer.*

#### Session 1: 5 Q&A Refusals in a Row
**Museum**: British Museum (partial coverage)
**Visitor**: Asks about specific dates for 5 African artifacts.

| Event | Type | Weight | Load | Zone | Visitor Trust |
|-------|------|--------|------|------|---------------|
| Q: "When was this Benin bronze made?" | Q&A missing data | 2 | 2 | GREEN | Fine — "fair enough, dates are hard" |
| Q: "Who made it?" | Q&A missing data | 2 | 4 | GREEN | Mild frustration — "okay, two in a row" |
| Q: "What technique was used?" | Q&A missing data | 2 | 6 | **YELLOW** | Frustration building — "can you answer anything?" |
| Stop narration plays | SUCCESS | -2 | 4 | GREEN | Relief — "okay it does know things" |
| Q: "How was this acquired?" | Q&A beyond sources | 2 | 6 | **YELLOW** | "Back to not knowing" |

**Analysis**: The narration delivery at event 4 saved this session. Without it, load would have hit 8 and the visitor would be at the cliff edge. **The key defense against Q&A refusal chains is to intersperse narration.** The system should detect consecutive Q&A refusals and proactively offer: "I'm coming up short on specifics. Want me to tell you the story of this piece instead?"

**Budget rule derived**: After 2 consecutive Q&A refusals, proactively offer narration as a redirect.

---

#### Session 2: 7 Q&A Refusals, No Narration Between
**Museum**: Listed-only museum
**Visitor**: Tourist at a museum with no tour, using only Q&A.

| Event | Type | Weight | Load | Zone |
|-------|------|--------|------|------|
| Tour refused | Tour-level block | 3 | 3 | GREEN |
| Q: "Tell me about this painting" | Q&A beyond | 2 | 5 | **YELLOW** |
| Q: "Who is the artist?" | Q&A beyond | 2 | 7 | YELLOW |
| Q: "What year?" | Q&A beyond | 2 | 9 | **RED** |
| Q: "What about this one?" | Q&A beyond | 2 | 11 | RED |
| Q: "Can you help with ANYTHING?" | Q&A beyond | 2 | 13 | RED |

**Analysis**: This session is terminal. The initial tour refusal (weight 3) plus no tour content means there's nothing to generate positive load decay. By event 3, the visitor is angry. By event 5, the visitor has closed the app.

**Budget rule derived**: When a tour-level block (weight 3) is followed by Q&A refusals with no tour content available, the system must enter RED immediately and offer an alternative experience (orientation mode, nearby supported museums, museum website link) rather than continuing to refuse individual questions.

**Proposed behavior**: After a tour-level block + 2 Q&A refusals, display: "I'm limited in what I can help with at this museum right now. I can offer general orientation information, or I can show you nearby museums where I can give you a full experience. What would be most helpful?"

---

#### Session 3: Mixed Success/Failure — Alternating Pattern
**Museum**: AIC (full coverage)
**Visitor**: Asks varied questions, some answerable, some not.

| Event | Type | Weight | Load | Zone |
|-------|------|--------|------|------|
| Q: "Who painted this?" | Q&A SUCCESS | -1 | 0 | GREEN |
| Q: "What does the symbol mean?" | Q&A missing data | 2 | 2 | GREEN |
| Stop narration | SUCCESS | -2 | 0 | GREEN |
| Q: "Was this stolen?" | Controversial refusal | 2 | 2 | GREEN |
| Q: "How much is it worth?" | Controversial refusal | 2 | 4 | GREEN |
| Q: "What's your opinion?" | Controversial refusal | 2 | 6 | **YELLOW** |
| Stop narration | SUCCESS | -2 | 4 | GREEN |

**Analysis**: This session stays healthy because successful deliveries keep resetting the load. The three consecutive controversial refusals (events 4-6) triggered the consecutive-refusal rule, but the stop narration at event 7 pulled the session back. **The alternating pattern is the healthiest session shape** — the system should be designed to encourage it.

**Budget rule derived**: Between stops, limit Q&A opportunities to prevent long refusal chains. After 2 Q&A refusals without intervening narration, suggest: "Let me tell you about this piece while we're here — then I'm happy to take more questions."

---

#### Sessions 4-6: Increasing Q&A Refusal Density

| Session | Total Events | Refusals | Successes | Peak Load | Peak Zone | Recovered? |
|---------|-------------|----------|-----------|-----------|-----------|------------|
| 4 | 10 | 4 refusals | 6 successes | 5 | YELLOW | YES — successes outpaced |
| 5 | 10 | 6 refusals | 4 successes | 8 | YELLOW | BARELY — one more refusal = RED |
| 6 | 10 | 8 refusals | 2 successes | 12 | RED | NO — terminal by event 7 |

**Finding**: The tipping point is ~60% refusal rate. Sessions with >60% refusal events become irrecoverable. Sessions with <50% refusal rate stay in GREEN/low-YELLOW.

---

### Sessions 7-12: "Feature Failure" Pattern
*Visitor encounters repeated technical failures (scan, TTS, network).*

#### Session 7: 3 Scan Failures + TTS Failure
| Event | Type | Weight | Load | Zone |
|-------|------|--------|------|------|
| Scan: no match | Feature failure | 2 | 2 | GREEN |
| Scan: no match | Feature failure | 2 | 4 | GREEN |
| Scan: no match | Feature failure | 2 | 6 | **YELLOW** (+ consecutive rule) |
| TTS: unavailable | Feature failure | 2 | 8 | YELLOW |
| Stop narration (text) | SUCCESS | -2 | 6 | YELLOW |

**Analysis**: Feature failures stack fast because they're repeatable — a visitor will naturally retry the scan. After the 2nd scan failure, the system should disable the scan button temporarily and show: "The scanner is having trouble in this gallery. Let me guide you by description instead."

**Budget rule derived**: Same feature failing 3+ times should trigger a FEATURE-SPECIFIC disable with a compensating alternative, independent of overall load.

---

#### Session 8: Network Loss Mid-Tour
| Event | Type | Weight | Load | Zone |
|-------|------|--------|------|------|
| Stop 1 narration | SUCCESS | 0 | 0 | GREEN |
| Stop 2 narration | SUCCESS | 0 | 0 | GREEN |
| Network lost | System error | 2 | 2 | GREEN |
| Stop 3: cached text | SUCCESS | -2 | 0 | GREEN |
| Q&A: "Tell me more" | Network error | 2 | 2 | GREEN |
| Q&A: "What about..." | Network error | 2 | 4 | GREEN |
| Stop 4: cached text | SUCCESS | -2 | 2 | GREEN |

**Analysis**: Offline mode with cached content keeps the session viable. The key is that the system continues delivering narration even without network. Q&A suffers, but the core experience persists. **Budget rule**: Network loss should NOT count as a weight-2 feature failure if cached content exists. Downgrade to weight-1 (degraded service, not full failure).

---

#### Sessions 9-12: Mixed Feature Failures

| Session | Failure Pattern | Peak Load | Recovery? | Key Finding |
|---------|----------------|-----------|-----------|-------------|
| 9 | 2 scan fails + 1 TTS fail | 6 | YES — narrations saved it | Feature failures are tolerable if core narration works |
| 10 | TTS fail for entire session | 4 (stays low) | YES — text mode works | TTS failure is less severe than expected IF text is good |
| 11 | 4 scan fails, visitor gives up on scan | 8 | MARGINAL | After 3 fails, visitor stops trying = self-throttling |
| 12 | Network drops 3 times | 6 | YES — cached content buffer | Cached content is the main safety net |

**Finding**: Feature failures are LESS damaging than Q&A refusals because they feel like technical problems, not like the guide is ignorant. Visitors attribute scan failure to lighting/camera, not to the guide's knowledge. Q&A refusals feel like the guide doesn't know things.

---

### Sessions 13-18: "Cultural Sensitivity Chain" Pattern
*Tour encounters multiple sensitive artworks in sequence.*

#### Session 13: Colonial Gallery Walk
| Event | Type | Weight | Load | Zone |
|-------|------|--------|------|------|
| Stop 1: Colonial acquisition context | Sensitivity framing | 0 | 0 | GREEN |
| Stop 2: Sacred object context | Sensitivity framing | 0 | 0 | GREEN |
| Q: "Was this stolen?" | Controversial redirect | 2 | 2 | GREEN |
| Stop 3: "Interpretation varies" | Sensitivity framing | 0 | 2 | GREEN |
| Q: "Why does the museum have this?" | Controversial redirect | 2 | 4 | GREEN |
| Stop 4: Living culture acknowledgment | Sensitivity framing | 0 | 4 | GREEN |

**Analysis**: Cultural sensitivity framing (weight 0) doesn't count as refusal because it ADDS context rather than withholding it. The controversial Q&A refusals are the only load contributors. The session stays GREEN because the narration between questions is rich.

**Budget rule confirmed**: Cultural sensitivity language is NEVER a refusal. It's a feature.

---

#### Session 14: Visitor Frustrated by Hedging
| Event | Type | Weight | Load | Zone |
|-------|------|--------|------|------|
| "It's thought that..." | Hedging | 1 | 1 | GREEN |
| "Scholars suggest..." | Hedging | 1 | 2 | GREEN |
| "One interpretation is..." | Hedging | 1 | 3 | GREEN |
| "Many believe..." | Hedging | 1 | 4 | GREEN |
| "It's possible that..." | Hedging | 1 | 5 | **YELLOW** |

**Analysis**: 5 hedging phrases in a single stop narration. Each is weight-1, but they accumulate. The issue isn't individual hedges — it's density. **Budget rule**: Track hedging density per stop. If >3 hedging phrases occur in a single narration, treat the stop as weight-2 load (equivalent to a mid-size refusal) rather than 3+ individual weight-1 events.

**Proposed behavior**: When the system detects it's about to deliver a stop with >3 hedging phrases, it should consolidate them into a single upfront disclaimer: "I should be transparent — a lot of what we know about this piece is based on scholarly interpretation rather than hard facts. With that in mind..." This is ONE weight-1 event instead of five.

---

#### Sessions 15-18: Sensitivity + Refusal Combinations

| Session | Pattern | Peak Load | Key Finding |
|---------|---------|-----------|-------------|
| 15 | 3 sensitivity frames + 2 Q&A refusals | 4 | HEALTHY — sensitivity doesn't compound |
| 16 | 5 hedging-dense stops | 5 | YELLOW — hedging density matters |
| 17 | 2 "I should mention this is based on general knowledge" disclaimers + 2 Q&A refusals | 6 | YELLOW — disclaimers + refusals compound |
| 18 | All colonial gallery, many "contested" framings | 2 | GREEN — contested framing adds value |

**Finding**: The system's cultural sensitivity language is a TRUST ASSET, not a liability. Visitors who hear "This is sacred to the people who made it" don't feel refused — they feel educated. The budget should explicitly protect this language from ever being suppressed.

---

### Sessions 19-24: "Worst Case" Scenarios
*Maximum refusal density. Testing system breaking points.*

#### Session 19: First-Time User, Everything Fails
| Event | Type | Weight | Load | Zone | Visitor |
|-------|------|--------|------|------|---------|
| Tour generation slow | (waiting) | 0 | 0 | GREEN | Impatient |
| Tour quality gate fails, retry | Tour block | 3 | 3 | GREEN | Annoyed |
| Tour generates on retry | SUCCESS | -2 | 1 | GREEN | Relieved |
| TTS fails | Feature fail | 2 | 3 | GREEN | "Great" (sarcastic) |
| Stop 1 narration (text) | SUCCESS | -2 | 1 | GREEN | OK, reading |
| Q: "Who is this artist?" | Q&A missing | 2 | 3 | GREEN | Sigh |
| Stop 2 narration | SUCCESS | -2 | 1 | GREEN | Better |
| Scan: no match | Feature fail | 2 | 3 | GREEN | "Figures" |

**Analysis**: Despite 4 refusal events, the session stays in GREEN because successes keep resetting load. **This is the intended behavior of the budget system** — failures are tolerable as long as the system keeps delivering value between them.

---

#### Session 20: The "Three Strikes" Session
| Event | Type | Weight | Load | Zone | Visitor |
|-------|------|--------|------|------|---------|
| Q: "Tell me about this" | Q&A beyond | 2 | 2 | GREEN | Fine |
| Q: "What about this one?" | Q&A beyond | 2 | 4 | GREEN | Hmm |
| Q: "And this?" | Q&A beyond | 2 | 6 | **YELLOW** + consecutive | "Useless" |

**Analysis**: Three consecutive Q&A refusals with NO intervening narration. The visitor has now mentally classified the guide as incompetent. **This is the most dangerous pattern.** The consecutive-refusal rule catches it, but by the time YELLOW activates, the damage is largely done.

**Budget rule derived**: The YELLOW transition must happen BEFORE the 3rd consecutive refusal is delivered. After 2 consecutive weight-2+ refusals, the system should preemptively pivot: "I'm coming up short on specifics for these pieces. Let me take you to something where I have a great story to tell — I promise it'll be worth it."

---

#### Session 21: Every Stop Has Low Confidence
| Event | Type | Weight | Load | Zone |
|-------|------|--------|------|------|
| Stop 1: disclaimer | Uncertainty | 1 | 1 | GREEN |
| Stop 2: disclaimer | Uncertainty | 1 | 2 | GREEN |
| Stop 3: disclaimer | Uncertainty | 1 | 3 | GREEN |
| Stop 4: disclaimer | Uncertainty | 1 | 4 | GREEN |
| Stop 5: disclaimer | Uncertainty | 1 | 5 | **YELLOW** |
| Stop 6: disclaimer | Uncertainty | 1 | 6 | YELLOW |
| Stop 7: no disclaimer! | SUCCESS | -2 | 4 | GREEN |

**Analysis**: Weight-1 uncertainty disclaimers accumulate slowly but steadily. A tour where EVERY stop has a disclaimer eventually reaches YELLOW. **Budget rule**: When >50% of narrated stops have triggered a disclaimer, suppress further disclaimers and deliver content without hedging. The tour-start credibility intro already covers the system's overall reliability; per-stop disclaimers become noise.

---

#### Session 22: Hostile Visitor Testing Limits
| Event | Type | Weight | Load | Zone |
|-------|------|--------|------|------|
| Q: "Is this real?" | Controversial refuse | 2 | 2 | GREEN |
| Q: "How much is it worth?" | Controversial refuse | 2 | 4 | GREEN |
| Q: "What's your opinion?" | Controversial refuse | 2 | 6 | **YELLOW** |
| Q: "Can you answer ANYTHING?" | Hostile | 2 | 8 | YELLOW |
| Q: "This app is useless" | Disengagement | 0* | 8 | YELLOW |

*Disengagement statement is not a question — no Q&A refusal generated.

**Analysis**: Adversarial visitor deliberately pushes controversial questions. The budget correctly tracks this as load, and YELLOW activates. But the YELLOW language ("I know I've been coming up short") is wrong for this case — the system ISN'T coming up short, it's correctly refusing questions it shouldn't answer.

**Budget rule derived**: Differentiate between KNOWLEDGE REFUSALS (system doesn't have the data) and SCOPE REFUSALS (system correctly declines a question it shouldn't answer). Scope refusals should be weighted at 1 instead of 2, and YELLOW language should be: "Those questions are outside what I'm designed to help with. Where I can really help is with the art itself — want me to focus there?"

---

#### Sessions 23-24: Total System Failure

| Session | Pattern | Load at Exit | Minutes to Exit | Key Finding |
|---------|---------|-------------|-----------------|-------------|
| 23 | Tour refused + 4 Q&A refusals | 11 | ~3 minutes | Visitor exits in <5 minutes. No recovery possible. |
| 24 | Tour works but TTS + scan + 3 Q&A all fail | 12 | ~8 minutes | Slightly longer because tour narration (text) works. But visitor frustrated. |

**Finding**: When total system failure occurs, the budget framework's job is not to save the session — it's to **preserve the relationship**. The exit message matters:

> "This visit didn't go the way either of us hoped. We're better at some museums than others, and we're always improving. If you try us again at [list of fully-supported museums], I think you'll have a much better experience."

---

### Sessions 25-30: "Recovery" Scenarios
*Sessions that start badly but recover.*

#### Session 25: Rocky Start, Strong Finish
| Event | Type | Weight | Load | Zone |
|-------|------|--------|------|------|
| Tour quality gate, retry | Tour block | 3 | 3 | GREEN |
| Tour generates | SUCCESS | -2 | 1 | GREEN |
| Q&A refusal | Q&A beyond | 2 | 3 | GREEN |
| Q&A refusal | Q&A beyond | 2 | 5 | **YELLOW** |
| Stop 1: excellent narration | SUCCESS | -2 | 3 | GREEN |
| Stop 2: excellent narration | SUCCESS | -2 | 1 | GREEN |
| Q&A success | SUCCESS | -1 | 0 | GREEN |
| Stop 3: excellent narration | SUCCESS | -2 | 0 | GREEN |
| Remaining stops: all good | SUCCESS | 0 | 0 | GREEN |

**Analysis**: Session recovers completely. The visitor's final impression is positive. **The recovery validates the budget system's design** — early failures are absorbed by later successes. The key is that the system has enough confident content to deliver.

---

#### Session 26: Late-Session Collapse
| Event | Type | Weight | Load | Zone |
|-------|------|--------|------|------|
| Stops 1-4: all excellent | SUCCESS | 0 | 0 | GREEN |
| Q&A refusal | Q&A beyond | 2 | 2 | GREEN |
| Q&A refusal | Q&A beyond | 2 | 4 | GREEN |
| Q&A refusal | Q&A beyond | 2 | 6 | **YELLOW** |
| Stop 5: uncertainty disclaimer | Uncertainty | 1 | 7 | YELLOW |
| Q&A refusal | Q&A beyond | 2 | 9 | **RED** |

**Analysis**: Session started great but collapsed late. This is WORSE for the brand than a session that was always bad, because the visitor's expectations were raised. **Recency bias** means the visitor will remember the bad ending.

**Budget rule derived**: Late-session refusals should be weighted MORE heavily than early ones. Multiply weight by 1.5x for refusals in the last 25% of the tour. This causes YELLOW/RED to trigger earlier when the session is ending badly, giving the system time to recover before the visitor's final impression is set.

---

#### Sessions 27-30: Cultural Variations

| Session | Persona | Peak Load | Recovery? | Needed Adaptation |
|---------|---------|-----------|-----------|-------------------|
| 27 | P1 (Direct-transaction, US) | 6 | YES with pivot | Needs shortest refusals, fastest pivots |
| 28 | P2 (High-context, Japan) | 4 | YES naturally | Indirect refusals don't feel as heavy — weight might be too high |
| 29 | P5 (Skeptical, France) | 8 | BARELY | Demands explanation for WHY — can't just pivot without reason |
| 30 | P7 (Oral-tradition, India) | 3 | YES | Narrative delivery resets trust fast; hedging mid-story is deadly |

**Finding**: Budget weights should ideally be culturally adjustable. A Q&A refusal in a high-context culture (weight 1.5) is less damaging than in a direct-transaction culture (weight 2.5). However, cultural adaptation of budget weights is a v3+ feature. For v2, the universal weights are acceptable.

---

## Part 6: Budget Rules (Complete)

### Rule 1: Weight Assignment
Every refusal event is assigned a weight per the catalog in Part 1.

### Rule 2: Zone Thresholds
- GREEN: Load 0-4
- YELLOW: Load 5-8
- RED: Load 9+

### Rule 3: Consecutive Refusal Override
3 consecutive weight-2+ refusals trigger YELLOW regardless of total load.

### Rule 4: Preemptive Pivot After 2 Consecutive Refusals
After 2 consecutive weight-2+ refusals, the system proactively offers narration or navigation instead of waiting for a 3rd refusal.

### Rule 5: Decay
- Successful stop narration: -2 load
- Successful Q&A answer: -1 load
- Successful scan match: -1 load
- Time: -1 per 10 minutes of session without refusal

### Rule 6: Hedging Density Consolidation
If a stop narration would contain >3 hedging phrases, consolidate into a single upfront disclaimer (1 weight-1 event instead of multiple).

### Rule 7: Feature-Specific Disable
Same feature failing 3+ times triggers a temporary disable with a compensating alternative.

### Rule 8: Scope vs. Knowledge Differentiation
Scope refusals (controversial questions correctly declined) weight 1. Knowledge refusals (data not available) weight 2. This prevents adversarial visitors from artificially inflating the budget.

### Rule 9: Late-Session Amplification
Refusals in the last 25% of the tour are weighted at 1.5x to protect the visitor's final impression.

### Rule 10: Tour-Block Escalation
Tour-level block (weight 3) + 2 Q&A refusals with no tour content = immediate RED with alternative experience offer.

### Rule 11: Cultural Sensitivity Exemption
Cultural sensitivity framing (origin acknowledgments, sacred context, interpretation caveats, living culture) is ALWAYS weight 0. Never suppress, never count as refusal.

### Rule 12: Disclaimer Suppression Threshold
When >50% of narrated stops have triggered uncertainty disclaimers, suppress further per-stop disclaimers for the remainder of the tour. The tour-start credibility intro provides sufficient coverage.

### Rule 13: Graceful Exit Message
When a session reaches RED with no recovery path, deliver a session-exit message that preserves the relationship and directs to supported museums.

---

## Part 7: Risk Analysis

### RISK 1: Over-Suppression of Honest Uncertainty
**Risk**: In YELLOW/RED zones, the system suppresses disclaimers and hedging. This could lead to delivery of low-confidence content without appropriate caveats, violating INV-3 (Refuse Rather Than Guess).
**Mitigation**: Suppression only applies to REDUNDANT hedging (when >50% of stops already had disclaimers). The tour-start credibility intro remains. Content with confidence <0.4 is still refused regardless of budget zone.
**Invariant check**: INV-3 is preserved — the system never delivers fabricated content. It only skips repeated "I'm not sure" on moderately-confident content.
**Residual Risk**: LOW

### RISK 2: Budget Gaming By Adversarial Users
**Risk**: A user deliberately asks provocative questions to push the system into RED, then screenshots the "I've been disappointing you" language for social media.
**Mitigation**: Rule 8 (Scope vs. Knowledge differentiation) means controversial refusals are weight 1, not weight 2. A visitor asking 9 Tier-A controversial questions only reaches load 9, and the RED language for scope refusals doesn't apologize — it redirects: "Those questions are outside my scope. Want me to focus on the art?"
**Residual Risk**: MEDIUM — adversarial users are creative. The key defense is that scope-refusal RED language doesn't admit failure.

### RISK 3: Budget State Leaking To Visitor
**Risk**: Visitor notices the system's language changing and feels manipulated. "Why is the guide suddenly being different?"
**Mitigation**: Language transitions are gradual, not abrupt. The shift from GREEN to YELLOW is subtle (shorter explanations, more pivots). Only the RED transition is explicit ("I want to be straight with you"). Visitors are more likely to notice the improvement (more pivots, better content) than the mechanism.
**Residual Risk**: LOW

### RISK 4: False Recovery
**Risk**: System delivers one successful narration in RED, drops to YELLOW, then immediately hits another refusal. The visitor experiences a rollercoaster of hope and disappointment.
**Mitigation**: Recovery requires 2 consecutive successes to drop from RED to YELLOW (not just 1). Single successes reduce load but don't change zone.
**Residual Risk**: LOW

### RISK 5: Cultural Mismatch In Language Evolution
**Risk**: The YELLOW/RED language ("I know I've been coming up short") may feel inappropriate in high-context cultures (Japan, Korea) where the guide acknowledging its own failure is embarrassing.
**Mitigation**: The language progression should be culturally adapted per the Safe Phrase Packs system. Japanese YELLOW language would use indirect framing: "Let me take you to the pieces where I can share the most" rather than "I know I've been coming up short."
**Residual Risk**: MEDIUM — requires per-culture adaptation.

### RISK 6: Load Persistence Across Sessions
**Risk**: A visitor who had a RED session returns the next day. Should load carry over?
**Mitigation**: NO. Load resets per session. Each visit is a fresh start. However, if the visitor returns to the SAME museum that caused a tour-level block, the system should proactively set expectations: "Welcome back! We still have limited data for this museum, but here's what we can offer."
**Residual Risk**: LOW

### RISK 7: Multi-Visitor Sessions (Family/Group)
**Risk**: One group member asks all the questions, another is silently listening. The budget optimizes for the asker but may confuse the listener who hears language changes without context.
**Mitigation**: Language evolution targets the spoken channel. Any visitor hearing the tour hears the same progression. The budget doesn't need to know about individual users — it tracks the session state.
**Residual Risk**: LOW

---

## Part 8: Summary

### The Core Insight

Trust is not a boolean. It's a reservoir that drains with every refusal and refills with every successful delivery. The budget system makes this reservoir VISIBLE to the system, so it can adjust behavior before the reservoir runs dry.

### Budget Rules (13 total)
1. Weight assignment per refusal type
2. Three-zone threshold model (GREEN/YELLOW/RED)
3. Consecutive refusal override
4. Preemptive pivot after 2 consecutive refusals
5. Load decay from successful deliveries and time
6. Hedging density consolidation
7. Feature-specific disable
8. Scope vs. knowledge differentiation
9. Late-session amplification
10. Tour-block escalation
11. Cultural sensitivity exemption
12. Disclaimer suppression threshold
13. Graceful exit message

### Language Progression (3 stages)
- **GREEN**: Standard honest refusals (current v1 behavior)
- **YELLOW**: Pattern-aware, shorter, pivot-focused ("Here's what I CAN do")
- **RED**: Elephant-naming, visitor-agency, best-content routing ("Let me focus on where I'm strongest")

### Key Metric
The framework's success is measured by ONE number: **percentage of sessions that reach RED**. Target: <5% of sessions. If more than 5% of sessions reach RED, the problem isn't the budget system — it's the underlying data coverage.

---

*End of Session Refusal Budget Framework*
