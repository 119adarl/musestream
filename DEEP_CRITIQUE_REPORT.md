# Deep Critique QA — Human Guide Integrity Report

**Agent:** MuseumGuideDeepCritic  
**Cycles:** 30  
**Focus:** Structural narrative integrity, emotional honesty, human realism  
**Builder:** Opus 4.6

---

## Executive Summary

The DeepCritic pass examined the Museum Guide's narrative pipeline through the lens of a veteran docent with 20+ years experience. Unlike previous QA passes that focused on UX, bugs, and polish, this pass asked: **"Would a great human guide ever say this?"**

The answer, across 30 cycles, was frequently "no." The system had accumulated layers of well-intentioned but dishonest narrative machinery — fabricated spatial claims, forced drama, clickbait teasers, sentimental platitudes, and meta-commentary that broke the fourth wall. Each individual piece was defensible in isolation. Together, they created a guide that sounded "AI-smart" rather than "human-wise."

The core philosophy-level decision: **prefer removal and restraint over addition.**

---

## Key Structural Changes Made

### 1. Fabrication Removal (Cycles 2-3)
- **Curatorial perspective templates** claimed knowledge of room layouts, windows, and sight lines we don't have. Replaced with abstract curatorial reasoning (thematic grouping, sequencing) that can be inferred from collection data.
- **Revisit hooks** referenced fabricated gallery names ("the contemporary wing", "the sculpture garden"). Replaced with honest references to what we didn't see.

### 2. Narrative Restraint (Cycles 4, 9, 14)
- **Light-treatment mode** added for skippable/optional stops. These now get only hook + surface + vivid detail + transition (4 acts instead of up to 14). Not every piece deserves a full dramatic treatment.
- **Walking commentary** reduced from 5 segments to 2 max. A guide says one thought between stops, not an essay.
- **Closing loops** reduced from every 3 stops to a single midpoint loop (tours 6+ stops only). The tour itself IS the summary.

### 3. Emotional Honesty (Cycles 7, 16-18)
- **Reflective conclusion** now sometimes skips the exhibit teaser (~30% of the time) for a more powerful, abrupt close.
- **"After you leave" phrases** no longer presume the visitor was moved. Rewritten to work regardless of emotional state.
- **Emotional arcs** rewritten from literary poetry to guide-style briefings. "One piece will stop you — not because it's famous, but because it knows you" became "There's one piece here that tends to stop people. We'll see if it stops you."
- **Closing thank-you** simplified from "these stories are now part of yours" to "Thanks for walking with me. Take your time on the way out."

### 4. Anti-Drama (Cycles 8, 24, 28)
- **Conflict/twist generation** made optional. Stops without natural conflict in their description no longer get forced drama. Only climax stops receive a guaranteed conflict.
- **Tension hooks** grounded in observation ("Something was changing when this was made. You can see it in the work.") instead of movie-trailer atmosphere ("The old world was dying. A new one struggled to be born.").
- **Climax preamble** reduced to tension-build only. "Why this is the peak" was removed — the SSML prosody shift communicates importance without verbal announcement.

### 5. Intelligence Respect (Cycles 11-12, 21-22, 25)
- **Colloquial openers** now only inject before opinion-bearing sentences (detected via keyword matching), not randomly before factual statements.
- **Vivid detail prefix** ("Notice this.") now appears 50% of the time; the other half delivers the detail directly for variety.
- **Check-in questions** rewritten from meta-tour satisfaction checks ("Is this tour giving you what you hoped for?") to art-engagement questions ("What caught your eye first? Before I said anything — what did you notice?").
- **Teasers** rewritten from clickbait ("Watch for a moment of irony that will make you rethink everything you assumed") to understated previews ("There's an interesting contradiction in one of the pieces. I'll point it out.").
- **Narrative connections** now only quote the central question explicitly at the first and last stops. Middle stops use implicit references ("Same question, different angle.") to avoid patronizing repetition.
- **Question hooks** changed from philosophical ("What would you sacrifice for beauty?") to observation-based ("What's the first thing your eye goes to? Hold that.").

### 6. Observation Over Sentiment (Cycles 19-20, 23, 30)
- **"Human Moment" hook templates** replaced across all 3 languages. Sentimental ("There's a heartbeat behind these colors") replaced with observation-based ("Look at the edges. See where the hand hesitated? That's real.").
- **"Thinking Aloud" section** (guide meta-commentary about their own choices) removed. Back-references to previous stops kept.
- **Over-explanation filter** restored "Of course" and "As I mentioned" as legitimate guide language.
- **Presence intros** neutralized: removed pre-judgments like "This one's special" and "Here's a good one."
- **Sentence length caps** relaxed from 14/20 to 18/25 words — overly aggressive splitting produces choppy prose that sounds MORE AI-generated.

---

## Philosophy-Level Decisions

| Decision | Rationale |
|----------|-----------|
| Never fabricate spatial claims | The visitor can see the room. If we claim a window that doesn't exist, trust is destroyed. |
| Not every piece needs conflict | Forcing drama onto a pleasant landscape painting is dishonest. Some pieces are simply good. |
| Don't presume emotional impact | "You leave carrying something invisible" tells the visitor what to feel. That's their choice. |
| Don't announce the climax | A guide slows down; they don't say "this is the important one." |
| Don't repeat the central question | The visitor heard it. Quoting it at every stop is patronizing. |
| Prefer removal over addition | When in doubt, say less. |

---

## Remaining Intentional Imperfections

1. **Generic fallback hooks still exist** — when narrative beats fail to generate, template hooks fire. These are now biased toward sensory/observation types, but they're still generic. A true fix requires exhibit-specific hook generation (LLM call).

2. **Curatorial perspective has no real museum data** — "These pieces are in conversation" is inferred from co-location, not actual curatorial intent. We can't know WHY a curator placed something without museum-specific data.

3. **Walking commentary randomization** is coin-flip based — bridge vs. look-for selection should ideally be informed by the next stop's content, not random chance.

4. **Colloquial opener detection** uses keyword matching — "I think this is beautiful" correctly triggers it, but "The artist thought differently" would false-positive on "think."

5. **The guide never says "I don't know"** — a real guide sometimes admits uncertainty. The system always speaks with authority even when the exhibit data is sparse.

6. **No silence-only stops** — sometimes a real guide stands in front of a piece and says nothing. Just stands there. The system can't do this.

---

## Cycle Log

| Cycle | Focus | Key Finding | Implementation |
|-------|-------|-------------|----------------|
| 1 | Hook templates | Generic mood-setters unconnected to specific pieces | Biased fallback toward sensory hooks |
| 2 | Curatorial perspective | Fabricated spatial claims (windows, room layout) | Removed unverifiable claims |
| 3 | Revisit hooks | Fabricated gallery names | Replaced with honest references |
| 4 | Stop weight | Every stop gets same 14-act treatment | Added light-treatment for optional stops |
| 5 | Orientation | Structure analysis | Confirmed well-structured; no change needed |
| 6 | Spatial phrases | Minor concern about "Come closer" behind ropes | Acceptable risk; no change |
| 7 | Reflective conclusion | Always 4 parts, structurally predictable | 30% chance of skipping exhibit teaser |
| 8 | Conflict/twist | Forced drama on every stop | Made conflict optional |
| 9 | Walking commentary | 5 segments = lecture while walking | Capped at 2 segments |
| 10 | Guide signature | Verified tour-level only | Correct; no change needed |
| 11 | Colloquial openers | Random injection before factual sentences | Gated behind opinion-keyword detection |
| 12 | Vivid detail prefix | "Notice this." pattern becomes predictable | 50% direct delivery |
| 13 | Check-in questions | Meta-tour satisfaction breaks fourth wall | Replaced with art-engagement questions |
| 14 | Closing loops | Every 3 stops = lecture technique | Single midpoint loop for 6+ stop tours |
| 15 | Sentence shortener | 14-word cap produces choppy prose | Relaxed to 18/25 words |
| 16 | After-you-leave | Presumes visitor was profoundly moved | Rewritten to work regardless of state |
| 17 | Thank-you | "These stories are now part of yours" | Simplified to direct farewell |
| 18 | Emotional arcs | Literary, not guide-like | Rewritten as warm briefings |
| 19 | Human moment hooks | Sentimental platitudes | Replaced with observation-based prompts |
| 20 | Thinking aloud | Guide admires own tour design | Removed meta-commentary |
| 21 | Teasers | Clickbait promises | Understated previews |
| 22 | Narrative connection | Question quoted at every stop | Implicit references for middle stops |
| 23 | Over-explanation filter | Strips legitimate guide language | Restored "Of course" / "As I mentioned" |
| 24 | Tension hooks | Movie-trailer atmosphere | Grounded in observation |
| 25 | Question hooks | Philosophy-class questions | Redirected to the art |
| 26 | Imagination prompts | Meta-commentary not spoken | Confirmed; no change needed |
| 27 | Temporal immediacy | Not in scriptwriter output | Confirmed; no change needed |
| 28 | Climax preamble | Verbally announces "this is the peak" | Reduced to tension-build only |
| 29 | Deeper layer system | Architecturally sound | No change needed |
| 30 | Presence intros | Pre-judge pieces ("this one's special") | Neutralized language |

---

*"I no longer feel the need to correct the guide — only to tastefully adjust it."*

— MuseumGuideDeepCritic, Cycle 30
