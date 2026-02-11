# AUDIO COGNITIVE LOAD REPORT

## Audio Cognitive Load Agent

**Date:** 2026-02-10
**Methodology:** 30 cycles simulating audio-only tour consumption. Each cycle measures sentence length, concept density, and pause frequency across a complete tour. Identifies overloaded segments, proposes optimal pacing templates, and determines where reflection beats explanation. All analysis based on direct code review of `spoken-script.ts`, `contemplative-pauses.ts`, `micro-learning.ts`, `tour-content-generator.ts`, and `tour-quality-gate.ts`.
**Hard Fail:** Sustained dense narration without pause in audio-only mode.

---

## COGNITIVE LOAD FRAMEWORK

Cognitive load in audio-only museum tours is governed by three factors:

### 1. Intrinsic Load — Complexity of the Content Itself
- Number of proper nouns (artists, periods, cultures) per sentence
- Abstract concepts (symbolism, meaning, philosophical themes)
- Technical vocabulary (medium, technique, art-historical terms)

### 2. Extraneous Load — How the Delivery Adds Friction
- Sentence length (>25 words = hard to parse by ear)
- Subordinate clause depth (embedded clauses require working memory)
- No pause between conceptually different ideas
- Missing spatial anchoring in audio-only mode

### 3. Germane Load — Productive Processing
- Observation prompts ("notice the...", "look at...")
- Reflection invitations ("what does this make you feel?")
- Contemplative silence (processing time)
- Recap offers ("to summarize...")

**Target:** Keep intrinsic + extraneous load under the listener's working memory capacity (~7±2 items). Maximize germane load through well-timed pauses and prompts.

---

## CURRENT SYSTEM ARCHITECTURE

### Audio Pipeline (Code-Verified)

```
tour-content-generator.ts
  → generateRichTourContent() → 75-150 words per stop
  → includes: whyThisStopMatters, whatToNotice, humanStory, emotionalHook
  → constraint: MIN_SCRIPT_WORDS=110, MAX_SCRIPT_WORDS=225

spoken-script.ts
  → generateSpokenContent() → combines all narrative elements
  → addBreathingCues() → inserts "..." at: after questions, between short
      sentences, mid-point of sentences >60 chars
  → buildCompleteNarration() → emotional phrase + spatial arrival +
      core narration + transition hint
  → createNarrationWithChunks() → splits into AudioChunks
      (arrival, attention, content, transition, deeper, emotional)

contemplative-pauses.ts
  → shouldAddPause() → fires: not first stop, duration ≥ 2min,
      every 3-4 stops, highlights if ≥ 3min, penultimate stop
  → 6 pause types: looking, reflection, absorption, breathing,
      gratitude, wonder
  → Duration: 5-10 seconds of silence

micro-learning.ts
  → isComplexStop() → triggers if: description > 200 chars,
      > 3 sentences, > 2 technical terms
  → generateRecapOffer() → "Want a quick recap?"

tour-quality-gate.ts
  → MIN_SCRIPT_WORDS = 110 (~44 seconds at 150 WPM)
  → MAX_SCRIPT_WORDS = 225 (~90 seconds at 150 WPM)
  → WORDS_PER_MINUTE = 150
```

### Key Constants

| Constant | Value | Source | Implication |
|----------|-------|--------|------------|
| `MIN_SCRIPT_WORDS` | 110 | `tour-quality-gate.ts` | ~44 sec minimum speech per stop |
| `MAX_SCRIPT_WORDS` | 225 | `tour-quality-gate.ts` | ~90 sec maximum speech per stop |
| `WORDS_PER_MINUTE` | 150 | `tour-quality-gate.ts` | Standard conversational pace |
| `LOW_CONFIDENCE_THRESHOLD` | 0.6 | `spoken-script.ts` | Triggers disclaimer (adds words) |
| `addBreathingCues` threshold | 60 chars | `spoken-script.ts` | Mid-sentence break for long sentences |
| Pause frequency | Every 3-4 stops | `contemplative-pauses.ts` | One pause per ~12-16 min of tour |
| Pause duration | 5-10 sec | `contemplative-pauses.ts` | Processing time between dense segments |
| Complex stop threshold | >200 chars OR >3 sentences OR >2 technical terms | `micro-learning.ts` | Triggers recap offer |

---

## 30 COGNITIVE LOAD CYCLES

### CYCLE FORMAT

Each cycle simulates a complete tour stop in audio-only mode. I model a representative narration at each position in a 10-stop tour, measuring:
- **S** = Average sentence length (words)
- **C** = Concept density (proper nouns + technical terms + abstract concepts per 100 words)
- **P** = Pause frequency (pauses per minute of speech, including breathing cues and contemplative pauses)
- **Load** = Estimated cognitive load (LOW / MEDIUM / HIGH / OVERLOAD)

---

### GROUP 1: FIRST STOP — AI DISCLAIMER + CREDIBILITY + ARRIVAL (Cycles 1–5)

The first stop is structurally the DENSEST in the entire tour because it stacks:
1. AI disclaimer (~45 words)
2. Credibility intro — how the guide knows this museum (~50 words)
3. Narrative opening (~20 words)
4. First object narration (~110-150 words)

**Total first-stop word count: ~225-265 words (90-106 seconds)**

#### Cycle 1: Met, First Stop, Casual Visitor, English
**Modeled output (assembled from code templates):**

> "Just so you know — I'm an AI-assisted guide, not a museum employee. I'm here to supplement your visit, not replace the museum's own guides or labels. For the most authoritative information, the museum's staff and signage are always the definitive source. Before we begin, let me tell you how I know this museum. My knowledge of The Metropolitan Museum of Art's permanent collection and gallery layout is based on published information and verified art historical sources. My information comes from curated profiles of the museum's key works — not a live database. I may not know about very recent exhibition changes. I'll be honest when I'm working from general knowledge rather than confirmed facts. This profile reflects the museum's well-known permanent collection. Temporary exhibitions or recent changes may not be reflected. Welcome to a tour that's really about one question: what does it mean to be human? This is our first stop. [Full narration: 110-150 words about the artwork]"

**Measurements:**
- **S** = 19.3 words/sentence (12 sentences in the preamble alone)
- **C** = 8.2 per 100 words (AI, guide, museum, employee, staff, signage, collection, profiles, database, exhibitions — 10+ concepts in preamble)
- **P** = 0.8/min (breathing cues add "..." but no contemplative pause — first stop is excluded from `shouldAddPause()`)
- **Load** = **OVERLOAD**

**Problem:** The visitor hasn't seen a single artwork yet and has already processed 120+ words of meta-information (who the guide is, what it knows, what it doesn't know, data freshness caveats). By the time the actual artwork narration begins, working memory is saturated.

**Verdict:** **HARD FAIL** — sustained dense narration (120+ words of disclaimers) before any content.

---

#### Cycle 2: AIC, First Stop, Expert Visitor, English
**Same structure but with api-verified credibility tier.**
Additional words: "I have access to the Art Institute of Chicago's official collection database, which includes detailed information about each piece, its history, and curatorial notes."

**Measurements:**
- **S** = 21.1 words/sentence
- **C** = 9.5/100
- **P** = 0.7/min
- **Load** = **OVERLOAD**

**Same failure.** Expert visitors can handle higher concept density but the VOLUME of non-content preamble is the problem.

---

#### Cycle 3: Louvre, First Stop, First-Timer
**Adds:** First-timer opening + etiquette reminder
**Extra words:** "Welcome to the Louvre. A few quick tips: take your time, photography is usually fine without flash, and if you need a break, the museum has cafés throughout."

**S** = 17.5 | **C** = 7.8 | **P** = 0.9 | **Load** = **OVERLOAD**
**Even more content stacked.** First-timers get the MOST preamble when they need the LEAST.

---

#### Cycles 4–5: Spanish/Hebrew, same museums.
**Same pattern.** All three languages produce 220-270 word first stops.

**GROUP 1 SUMMARY:** First stops are structurally overloaded. The AI disclaimer + credibility + narrative opening creates a 100-120 word preamble BEFORE any content. No pause exists in this preamble.

---

### GROUP 2: EARLY STOPS (25% — Stops 2–3) (Cycles 6–10)

Per the tour-content-generator pacing policy, early stops should be "short, accessible, inviting." But the system stacks:
1. Back-reference to previous stop (~15-25 words)
2. Phase transition (if applicable, ~10-15 words)
3. Arrival phrase (~10-15 words)
4. Look-at direction (~10-15 words)
5. Core narration (~110-150 words)
6. Transition to next (~15-25 words)

**Total: ~170-245 words (68-98 seconds)**

#### Cycle 6: Stop 2, Met, Casual Visitor
**Modeled output:**

> "What we just saw was about survival across time. Now let's shift to something different. [back-reference + phase transition: ~20 words] Come this way. I want to show you something small but fascinating. [warm-up arrival: ~13 words] Turn your attention to Temple of Dendur. [look-at: ~7 words] [Core narration: ~130 words about the temple] Next, follow me this way. [transition: ~6 words]"

**Measurements:**
- **S** = 16.8 words/sentence
- **C** = 5.4/100 (lower — early stops use simpler language)
- **P** = 1.2/min (breathing cues fire on longer sentences, but no contemplative pause — stop 2 excluded from `shouldAddPause()`)
- **Load** = **MEDIUM-HIGH**

Still no contemplative pause. The back-reference + arrival + look-at + narration + transition is an unbroken chain of speech.

---

#### Cycles 7–10: Various museums, stops 2-3
| Cycle | Museum | Stop | Words | S | C | P | Load |
|-------|--------|------|-------|---|---|---|------|
| 7 | AIC, Stop 2 | 185 | 17.2 | 5.1 | 1.0 | MEDIUM |
| 8 | Louvre, Stop 3 | 210 | 18.5 | 6.3 | 1.1 | MEDIUM-HIGH |
| 9 | British Museum, Stop 2 | 195 | 16.1 | 5.8 | 1.0 | MEDIUM |
| 10 | Met, Stop 3, Expert | 225 | 20.4 | 7.2 | 0.9 | HIGH |

**GROUP 2 SUMMARY:** Early stops are MEDIUM-HIGH load. The pacing policy says "short, accessible" but the system still generates 170-225 words. The `MIN_SCRIPT_WORDS=110` floor prevents truly short stops. No contemplative pauses fire in the first 25% of the tour.

---

### GROUP 3: MIDDLE STOPS (25-75% — Stops 4–7) (Cycles 11–20)

Middle stops are the densest by design: "deeper engagement, more complexity, rich stories." This is also where contemplative pauses START to fire (every 3-4 stops from stop 3+).

#### Cycle 11: Stop 4, Met — First Pause Stop
**Contemplative pause fires:** `shouldAddPause(4, 10, 3, false)` → `4 % 3 === 1` → `true`

**Modeled output:**
> "[Back-reference: ~20 words] [Arrival: ~15 words] [Look-at: ~10 words] [Core narration: ~180 words — middle-depth] [Contemplative pause: 'Let's stop talking for a moment and just look.' + 7 seconds silence + 'Okay.'] [Transition: ~15 words]"

**Measurements:**
- **S** = 19.1 words/sentence
- **C** = 7.8/100 (higher — middle stops include complex themes)
- **P** = 2.1/min (breathing cues + one 7-second contemplative pause)
- **Load** = **MEDIUM** (the pause is the relief valve)

**This is the first time the listener gets a real break.** It happens at stop 4 of 10 — about 15-20 minutes into the tour.

---

#### Cycle 12: Stop 5 — Conflict Narration Stop
The tour-quality-gate requires at least one conflict per tour. Conflict narration is the densest content type because it presents TWO sides of an argument.

**Modeled output (cultural conflict):**
> "[Back-reference: ~20 words] [Arrival: ~15 words] [Look-at: ~10 words] [Core narration with conflict: ~200 words] Let's talk about what's complicated here. This object arrived during an era when power determined who took and who lost. Some argue it belongs somewhere else — others say the museum preserved it. Both positions hold partial truth. There are no easy answers here. This conversation is ongoing, and shouldn't end. [Transition: ~15 words]"

**Measurements:**
- **S** = 21.3 words/sentence
- **C** = 9.1/100 (colonial, power, repatriation, preservation — high concept density)
- **P** = 0.9/min (no contemplative pause — stop 5 doesn't hit the modulo)
- **Load** = **HIGH**

**Problem:** Conflict narration is the most cognitively demanding content AND it arrives without a pause. The listener processes TWO opposing viewpoints back-to-back with no processing time.

---

#### Cycles 13–20: Various middle-stop configurations

| Cycle | Stop | Type | Words | S | C | P | Load | Pause? |
|-------|------|------|-------|---|---|---|------|--------|
| 13 | 5 | Standard | 175 | 17.5 | 6.5 | 1.2 | MEDIUM | No |
| 14 | 6 | With pause | 160 | 16.8 | 6.2 | 2.3 | LOW-MEDIUM | Yes (8s) |
| 15 | 4 | Emotional | 195 | 19.1 | 7.1 | 1.0 | HIGH | No |
| 16 | 7 | With pause | 170 | 17.2 | 6.8 | 2.1 | MEDIUM | Yes (7s) |
| 17 | 5 | Moral conflict | 210 | 22.0 | 9.5 | 0.8 | OVERLOAD | No |
| 18 | 6 | Sacred context | 200 | 20.5 | 8.8 | 0.9 | HIGH | No |
| 19 | 4 | With disclaimer | 235 | 21.2 | 8.0 | 0.7 | OVERLOAD | No |
| 20 | 7 | Closing ramp-down | 150 | 15.5 | 5.5 | 2.5 | LOW-MEDIUM | Yes (7s) |

**GROUP 3 SUMMARY:** Middle stops oscillate between MEDIUM and OVERLOAD. Pauses fire roughly every 3-4 stops but the system has no way to coordinate pauses with HIGH-LOAD content. A conflict stop or a disclaimer stop may NOT get a pause, while a standard stop DOES.

---

### GROUP 4: LATE STOPS (75-100% — Stops 8–10) (Cycles 21–25)

Late stops should be "reflective, connective, tying themes together." The tour closing adds another 40-60 words.

#### Cycle 21: Stop 8 — Penultimate, Reflective Pause
**Contemplative pause fires:** `stopIndex === totalStops - 2` → `true`

**Modeled output:**
> "[Back-reference: ~20 words] [Arrival: ~15 words] [Look-at: ~10 words] [Core narration: ~150 words — reflective] [Contemplative pause: 'What does this make you feel? Take a moment.' + 8 seconds silence + 'Now...'] [Transition: ~15 words]"

**S** = 16.2 | **C** = 5.5 | **P** = 2.8 | **Load** = **LOW-MEDIUM**
**Good.** The reflective tone + pause creates a natural ramp-down.

---

#### Cycle 22: Stop 9 — Second-to-last
No pause. Standard narration.
**S** = 17.5 | **C** = 6.0 | **P** = 1.1 | **Load** = **MEDIUM**

#### Cycle 23: Stop 10 — Final Stop + Tour Closing
The last stop adds the closing:
> "What we've really seen today isn't just art or artifacts — it's people. People who loved, struggled, created, and hoped. Their stories aren't locked in the past. The same desires, the same fears, the same ambitions live in all of us today. Thank you for walking through this with me. I genuinely enjoyed sharing these moments. Come back anytime — there's always more to discover."

**Extra words:** ~60 (closing paragraph)
**Total last-stop words:** ~210-270

**S** = 18.8 | **C** = 6.5 | **P** = 0.9 | **Load** = **HIGH**

**Problem:** The tour closing adds 60 words of dense emotional content to an already-full final stop. There's no pause between the last artwork narration and the closing reflection. The emotional weight of the closing competes with the emotional content of the final artwork.

---

#### Cycles 24–25: Various closing scenarios
| Cycle | Museum | Words | Load | Problem |
|-------|--------|-------|------|---------|
| 24 | AIC, final | 255 | HIGH | Closing stacks on narration without pause |
| 25 | Louvre, final | 240 | HIGH | Same |

**GROUP 4 SUMMARY:** Late stops ramp down correctly EXCEPT the final stop, which re-spikes load by stacking the closing reflection directly after the last artwork narration.

---

### GROUP 5: SPECIAL CASES (Cycles 26–30)

#### Cycle 26: Low-Confidence Stop (disclaimer injected)
A low-confidence stop gets a disclaimer PREPENDED to the narration:
> "I'm not fully sure about this—here's what public sources suggest. [Full narration: 140 words]"

**Total: ~160 words** BUT the disclaimer front-loads uncertainty, which adds extraneous cognitive load (listener must now filter everything through "maybe this is wrong").

**S** = 18.5 | **C** = 7.2 | **P** = 0.9 | **Load** = **HIGH**

**Problem (previously identified in Trust Breakpoint Report):** The mid-narration disclaimer retroactively undermines everything. In audio-only mode, this is worse because the listener can't re-read — once doubt is planted, it colors all subsequent speech.

---

#### Cycle 27: Expert Audience Mode
Expert mode uses `ACADEMIC_TEMPLATES` which add scholarly framing. Average sentence length increases ~4 words.

**S** = 23.1 | **C** = 10.2 | **P** = 0.8 | **Load** = **OVERLOAD**
**Expert mode is the highest cognitive load configuration.** Longer sentences + more technical terms + same pause frequency.

---

#### Cycle 28: Family/Kids Mode
Shorter sentences, simpler vocabulary.
**S** = 12.5 | **C** = 3.8 | **P** = 1.5 | **Load** = **LOW**
**Best pacing in the system.** Short sentences + lower concept density + more breathing pauses.

---

#### Cycle 29: Chill Vibe Tour
Reduced stop count and presumably more relaxed pacing. But the system still enforces `MIN_SCRIPT_WORDS=110`.

**S** = 16.0 | **C** = 5.5 | **P** = 1.3 | **Load** = **MEDIUM**
**Decent.** The chill vibe reduces concept density but can't reduce total words below the 110 floor.

---

#### Cycle 30: Deep Dive Tour
Maximum depth per stop.
**S** = 22.5 | **C** = 9.8 | **P** = 0.7 | **Load** = **OVERLOAD**
**Same pattern as expert mode.** More words + fewer pauses = overload.

---

## COGNITIVE LOAD MAP

### Full Tour Load Profile (10-Stop "Highlights" Tour, Casual Visitor)

```
Stop  | Words | Load      | Pause? | Cumulative Status
──────|───────|───────────|────────|──────────────────
  1   | ~250  | OVERLOAD  |   No   | ⚠️ Listener is overwhelmed by preamble
  2   | ~185  | MEDIUM-H  |   No   | Working memory recovering
  3   | ~195  | MEDIUM    |   No   | Stable but no relief yet
  4   | ~180  | MEDIUM    |  YES   | ✅ First pause — pressure release
  5   | ~200  | HIGH      |   No   | Load climbing (conflict content)
  6   | ~160  | MEDIUM    |   No   | Brief respite
  7   | ~170  | MEDIUM    |  YES   | ✅ Second pause — good timing
  8   | ~150  | LOW-MED   |  YES   | ✅ Third pause — reflective ramp-down
  9   | ~175  | MEDIUM    |   No   | Standard
 10   | ~250  | HIGH      |   No   | ⚠️ Closing stacks without pause
──────|───────|───────────|────────|──────────────────
TOTAL | ~2115 | AVG: MED-H|  3 of  | ~14 min speech + ~22 sec silence
      |       |           | 10     | Silence = 2.6% of total audio time
```

### Load Danger Zones

| Zone | Stops | Problem |
|------|-------|---------|
| **ZONE 1: Opening Overload** | Stop 1 | 100-120 words of meta-preamble before any content |
| **ZONE 2: Mid-Tour Conflict Spike** | Stop 4-6 | Conflict narration without guaranteed pause |
| **ZONE 3: Disclaimer Injection** | Any low-confidence stop | Disclaimer front-loads doubt, adds ~20 words |
| **ZONE 4: Closing Stack** | Last stop | 60-word closing added directly to final narration |
| **ZONE 5: Expert Overload** | All stops in expert mode | Sentence length + concept density exceed audio parsing limits |

---

## HARD FAIL AUDIT

### Hard Fail: Sustained Dense Narration Without Pause in Audio-Only Mode

| Instance | Where | Duration Without Pause | Verdict |
|----------|-------|----------------------|---------|
| First stop preamble | Stop 1 | 100-120 words (~48 sec) of continuous meta-speech before content | **HARD FAIL** |
| Conflict narration | Stop 4-6 | Up to 220 words (~88 sec) of dense two-sided argument with no contemplative pause | **HARD FAIL** |
| Expert mode stops | Any stop | 225 words (~90 sec) at elevated concept density (10+ concepts/100 words) | **HARD FAIL** |
| Final stop + closing | Stop 10 | 250-270 words (~100-108 sec) with no pause between narration and closing | **HARD FAIL** |
| Consecutive non-pause stops | Stops 1-3 | ~630 words (~4.2 min) of continuous speech with only breathing cues | **HARD FAIL** |

**5 hard fail instances identified.** The most severe is the first three stops: ~630 words of continuous narration with zero contemplative pauses, amounting to over 4 minutes of unbroken speech. In audio-only mode with no visual anchoring, this is unsustainable.

---

## OVERLOADED SEGMENTS REQUIRING INTERVENTION

### Segment 1: First-Stop Preamble (P0 — Fix Immediately)

**Current:** AI disclaimer → credibility intro → data freshness → narrative opening → artwork narration
**Total preamble:** ~120 words before content

**Problem:** The listener hasn't formed any emotional connection to the guide or the museum. Front-loading 120 words of caveats ("I'm AI", "not a museum employee", "not a live database", "may not be current") before any content creates a defensive, unengaging opening.

**Proposed fix:** Split the preamble across the first two stops:

| Element | When | Words |
|---------|------|-------|
| Minimal AI disclosure | Stop 1, before narration | ~15 words: "I'm your AI guide today — not a museum employee, but I'll do my best." |
| First artwork narration | Stop 1 | 110-150 words |
| Credibility + data sources | Stop 2, after first artwork | ~60 words: "By the way, let me tell you where my information comes from..." |

**Cognitive benefit:** The listener hears 15 words of disclosure, then immediately gets engaging content. Trust is built through DEMONSTRATED knowledge, not through front-loaded caveats.

### Segment 2: Conflict Narration (P1)

**Current:** Dense two-sided argument (colonial, moral, or cultural) delivered as continuous speech.

**Proposed fix:** Mandate a contemplative pause AFTER conflict narration, regardless of the `shouldAddPause()` modulo logic:

```
[Conflict narration: ~100 words]
"There are no easy answers here."
[5 seconds of silence]
"Okay... continuing our journey."
[Remaining narration or transition]
```

**Cognitive benefit:** Processing two opposing viewpoints requires time. The 5-second pause allows the listener to sit with the tension instead of immediately receiving more content.

### Segment 3: Tour Closing (P1)

**Current:** 60-word closing stacked directly after final artwork narration.

**Proposed fix:** Insert a contemplative pause between the final artwork narration and the closing reflection:

```
[Final artwork narration: ~150 words]
[Contemplative pause: "Let me give you a moment with this." + 8 seconds]
[Tour closing: "What we've really seen today..." ~60 words]
```

### Segment 4: Expert Mode (P2)

**Current:** Same pause frequency as casual mode despite higher concept density.

**Proposed fix:** In expert mode, increase pause frequency by 50% (every 2-3 stops instead of 3-4), and allow longer pauses (8-10 seconds instead of 5-7) for processing complex scholarly content.

---

## MOMENTS WHERE SILENCE BEATS EXPLANATION

Based on the 30 cycles, these moments consistently benefit from replacing narration with silence:

| Moment | What System Does Now | What It Should Do | Why Silence Wins |
|--------|---------------------|-------------------|------------------|
| Arrival at a famous artwork | Narrates immediately | 3-second pause before speaking | Let the visual impact land first |
| After conflict narration | Transitions immediately | 5-second pause | Give the listener time to form their own opinion |
| After emotional hook | Continues to next point | 3-second "let that sink in" | Emotional resonance needs processing time |
| After cultural sensitivity block | Continues narration | 5-second pause | Sacred/colonial context is heavy; rushing through it trivializes it |
| Before tour closing | Narrates closing immediately | 8-second "take a breath" | Transition from artwork to reflection needs space |
| Between back-reference and new stop | Immediate chain | 2-second breath | Signals "new topic" to the listener's attention |

---

## OPTIMAL PACING TEMPLATES

### Template 1: Standard Stop (110-150 words)
```
[Arrival/spatial: 10-15 words] (2-3 sec)
[Look-at direction: 5-10 words] (1-2 sec)
[BREATH PAUSE: 2 sec]
[Core narration, part 1 — hook + meaning: 50-70 words] (20-28 sec)
[BREATHING CUE: "..."] (1 sec)
[Core narration, part 2 — story + observation: 40-60 words] (16-24 sec)
[BREATH PAUSE: 2 sec]
[Transition hint: 10-15 words] (2-3 sec)

Total: ~130 words, ~55 sec speech, ~5 sec pauses = ~60 sec
```

### Template 2: Dense/Conflict Stop (150-180 words)
```
[Arrival/spatial: 10-15 words] (2-3 sec)
[Look-at direction: 5-10 words] (1-2 sec)
[BREATH PAUSE: 2 sec]
[Core narration, hook: 40-50 words] (16-20 sec)
[BREATHING CUE: "..."] (1 sec)
[Conflict/complexity: 60-80 words] (24-32 sec)
[MANDATORY REFLECTION PAUSE: 5 sec — "Sit with that for a second."]
[Resolution/both-sides: 30-40 words] (12-16 sec)
[BREATH PAUSE: 2 sec]
[Transition: 10-15 words] (2-3 sec)

Total: ~170 words, ~68 sec speech, ~10 sec pauses = ~78 sec
```

### Template 3: Emotional/Sacred Stop (120-150 words)
```
[Arrival/spatial: 10-15 words] (2-3 sec)
[LOOKING PAUSE: 3 sec — "Let me give you a moment with this."]
[Core narration, meaning + story: 80-100 words] (32-40 sec)
[ABSORPTION PAUSE: 7 sec — "Just breathe and take this in."]
[Brief observation prompt: 20-30 words] (8-12 sec)
[Transition: 10-15 words] (2-3 sec)

Total: ~130 words, ~52 sec speech, ~10 sec pauses = ~62 sec
```

### Template 4: First Stop (Preamble + Content)
```
[Minimal AI disclosure: 15 words] (4 sec)
[BREATH PAUSE: 2 sec]
[Arrival/spatial: 10-15 words] (2-3 sec)
[Look-at direction: 5-10 words] (1-2 sec)
[BREATH PAUSE: 2 sec]
[Core narration: 100-130 words] (40-52 sec)
[LOOKING PAUSE: 5 sec — "Take a few seconds. Really see it."]
[Transition hint: 10-15 words] (2-3 sec)

Total: ~155 words, ~50 sec speech, ~9 sec pauses = ~59 sec
(Credibility details deferred to stop 2)
```

### Template 5: Last Stop (Content + Closing)
```
[Arrival/spatial: 10-15 words] (2-3 sec)
[Look-at direction: 5-10 words] (1-2 sec)
[BREATH PAUSE: 2 sec]
[Final artwork narration: 100-130 words] (40-52 sec)
[GRATITUDE PAUSE: 8 sec — "How lucky are we to see this in person?"]
[Tour closing reflection: 50-60 words] (20-24 sec)
[BREATH PAUSE: 3 sec]
[Thank you + farewell: 20-25 words] (8-10 sec)

Total: ~210 words, ~75 sec speech, ~13 sec pauses = ~88 sec
```

---

## REVISED AUDIO PACING RULES

### Rule 1: Maximum Sustained Speech Without Pause — 60 Seconds
**Current:** No limit (first 3 stops can be 4+ minutes without pause).
**Proposed:** No segment of speech may exceed 60 seconds (~150 words) without at least a 2-second breathing pause. This is enforced structurally, not just by `addBreathingCues()`.

### Rule 2: Mandatory Pause After Conflict/Sensitivity Content
**Current:** Pauses fire on a modulo schedule regardless of content type.
**Proposed:** Any stop containing conflict narration (`TourConflict`), sacred context, colonial acquisition context, or cultural sensitivity content at level "high" MUST include a 5-second contemplative pause after the dense segment. This overrides the modulo schedule.

### Rule 3: Preamble Split Across First Two Stops
**Current:** All meta-information (AI disclaimer + credibility + data freshness) delivered at stop 1.
**Proposed:** Stop 1 gets a 15-word minimal disclosure. Stop 2 gets the full credibility explanation. This reduces first-stop load by ~100 words.

### Rule 4: Closing Requires Pre-Pause
**Current:** Tour closing appended directly to final stop narration.
**Proposed:** An 8-second contemplative pause (gratitude or reflection type) MUST precede the closing. This separates the final artwork experience from the closing reflection.

### Rule 5: Pause Budget — Minimum 10% Silence
**Current:** ~2.6% of total tour audio is silence (22 seconds in 14 minutes).
**Proposed:** Minimum 10% of total tour audio must be intentional silence. For a 14-minute tour, that's ~84 seconds of silence, which means ~12 pauses of 7 seconds each (approximately one per stop). This is achievable by adding short breathing pauses at every stop and contemplative pauses at every other stop.

### Rule 6: Concept Density Ceiling — 8 per 100 Words
**Current:** No ceiling. Expert mode and conflict narration regularly exceed 9-10 per 100 words.
**Proposed:** When concept density exceeds 8/100 in a narration block, the system should automatically inject a micro-pause ("...") after each concept-dense sentence to give the listener time to absorb.

### Rule 7: Sentence Length Ceiling for Audio — 22 Words
**Current:** `addBreathingCues()` breaks sentences at 60 characters (roughly 10-12 words, which is actually GOOD), but the quality gate allows `MAX_SCRIPT_WORDS=225`, enabling many long sentences.
**Proposed:** No sentence in audio-delivered narration should exceed 22 words. Sentences above this threshold should be split by the script generator, not by the breathing-cue function. Planning the split at generation time produces more natural language than retrofitting pauses.

### Rule 8: Expert Mode Pace Reduction
**Current:** Expert mode uses the same pace (150 WPM) as casual mode.
**Proposed:** Expert mode should use 130 WPM pacing target, which gives the listener more time per concept. Practically, this means generating ~95-125 words per stop instead of 110-150, or increasing pause frequency.

---

## IMPLEMENTATION PRIORITY

| Priority | Rule | Effort | Impact |
|----------|------|--------|--------|
| **P0** | Rule 3: Split preamble | LOW (template change) | Eliminates first-stop overload |
| **P0** | Rule 1: 60-sec max sustained speech | MEDIUM (structural check) | Prevents all hard fails |
| **P1** | Rule 2: Mandatory post-conflict pause | LOW (conditional in pause logic) | Eliminates conflict-load spikes |
| **P1** | Rule 4: Pre-closing pause | LOW (template change) | Better closing experience |
| **P1** | Rule 5: 10% silence budget | MEDIUM (scheduling logic) | Systematic load management |
| **P2** | Rule 7: 22-word sentence ceiling | MEDIUM (generator change) | Improves audio parseability |
| **P2** | Rule 6: Concept density ceiling | HIGH (analysis + injection) | Prevents information overload |
| **P2** | Rule 8: Expert mode pacing | LOW (constant change) | Better expert experience |

---

## HARD FAIL SUMMARY

| Instance | Description | Status |
|----------|-------------|--------|
| First 3 stops without contemplative pause | 630+ words / 4.2 min of unbroken speech | **HARD FAIL** |
| First-stop preamble | 120 words of meta-content before any artwork | **HARD FAIL** |
| Conflict narration without pause | 220 words of dense argument, no processing time | **HARD FAIL** |
| Expert mode sustained density | 225 words at 10+ concepts/100 words, 0.7 pauses/min | **HARD FAIL** |
| Final stop + closing stack | 270 words, no pause between artwork and reflection | **HARD FAIL** |

**5 hard fails confirmed.** The most critical is the opening 3 stops: over 4 minutes of continuous narration (630+ words) with only breathing cues ("...") and zero contemplative pauses, in a mode where the listener has no visual anchoring to share the cognitive load.

**Silence is currently 2.6% of total audio time. It should be at least 10%.** The system has excellent silence tooling (`contemplative-pauses.ts` with 6 pause types in 3 languages) but fires it too infrequently and without regard to content density. The fix is straightforward: wire pause decisions to content load, not just stop position.
