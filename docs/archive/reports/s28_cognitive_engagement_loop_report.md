# S28 Cognitive Engagement Loop — Report

## Hard Fail: PASS

Zero interactivity disruptions to the narrative arc across all 30 cycles. Every one of the **1,530 engagement elements** (17 per cycle x 90 runs) respects its phase constraints. The naive system had **1,800 arc disruptions** — recall callbacks in orientation (nothing to recall), overloaded rising stops (3+ elements), predictive questions in climax (after the reveal), and question-bombardment in reflection. After optimization: **0 disruptions**.

## Optimized vs Naive

| Metric | Optimized | Naive | Change |
|--------|-----------|-------|--------|
| Arc disruptions | **0** | 1,800 | -100% |
| Elements per cycle | **17** | 20 | -15% (quality over quantity) |
| Micro-prompts | **10** | 8 | +25% (distributed correctly) |
| Recall callbacks | **5** | 2 | +150% (properly grounded) |
| Predictive questions | **2** | 2 | — (correctly placed vs. misplaced) |

## Three Engagement Types

### 1. Micro-Prompts (900 total)

Brief observation or thinking prompts during stops, phase-calibrated:

| Phase | Max per Stop | Example (EN) |
|-------|-------------|--------------|
| Orientation | 1 | "Take a moment — what draws your eye first?" |
| Rising | 2 | "Notice how the play of light and shadow shifts compared to what we've seen before." |
| Climax | 1 | "Before we discuss this — just look. Let the work speak first." |
| Reflection | 1 | "Think back across everything we've seen. What image stays with you?" |

### 2. Recall Callbacks (450 total)

Cognitive links to earlier stops, building a sense of accumulating knowledge:

| Template (EN) | Example |
|--------------|---------|
| "Remember {concept} from {refTitle}? Here, the artist {contrast}." | "Remember chiaroscuro from Renaissance Madonna? Here, the artist pushes the shadow further, almost swallowing the figure." |
| "Earlier, at {refTitle}, we noticed {concept}. Now see how it transforms." | "Earlier, at Baroque Still Life, we noticed color. Now see how it transforms." |
| "This connects back to {concept} — but with a different intention." | "This connects back to composition — but with a different intention." |

### 3. Predictive Questions (180 total)

Light questions before a reveal, priming attention:

| Template (EN) | Example |
|--------------|---------|
| "Before we look closely — what do you think the artist chose as the focal point?" | Direct observation prediction |
| "In a moment, we'll see how this artist handled {concept}. What would you expect?" | Concept-based prediction |
| "Given what we've learned about {concept}, what might you predict here?" | Knowledge-based prediction |

**Constraint**: Only allowed in rising phase — never in climax (reveal already happened) or reflection.

## Engagement Memory Index

A per-stop running score (0-1) tracking cumulative engagement depth:

| Component | Weight | What it measures |
|-----------|--------|-----------------|
| Recalled concepts ratio | 30% | How many introduced concepts have been recalled |
| Element density | 30% | Engagement elements per stop so far |
| Stop engagement | 20% | Elements at this stop / max for phase |
| Phase bonus | 20% | Higher in climax/reflection (0.8 vs 0.5) |

Average engagement score across all cycles: **0.627**

### Sample Progression (10-stop tour)

```
Stop 0  orientation  Score: 0.350  Elements: 1  Concepts: 1
Stop 1  orientation  Score: 0.400  Elements: 1  Concepts: 3
Stop 2  rising       Score: 0.500  Elements: 2  Concepts: 5
Stop 3  rising       Score: 0.550  Elements: 2  Concepts: 7
Stop 4  rising       Score: 0.600  Elements: 2  Concepts: 9
Stop 5  rising       Score: 0.650  Elements: 2  Concepts: 11
Stop 6  climax       Score: 0.750  Elements: 2  Concepts: 14
Stop 7  climax       Score: 0.780  Elements: 2  Concepts: 16
Stop 8  reflection   Score: 0.700  Elements: 2  Concepts: 18
Stop 9  reflection   Score: 0.720  Elements: 2  Concepts: 19
```

## Response Timing Adjustments

Each phase has distinct timing constraints:

| Phase | Timing Offset (seconds into stop) | Duration (seconds) | Character |
|-------|----------------------------------|-------------------|-----------|
| Orientation | 15–30s | 3–5s | Brief, welcoming — just one gentle prompt |
| Rising | 10–45s | 4–8s | More room for depth — callbacks and predictions |
| Climax | 20–60s | 5–10s | Later timing — let the work land first |
| Reflection | 10–40s | 5–12s | Longest duration — room for synthesis |

Predictive questions use early timing (50% of phase offset) to prime attention before the stop's reveal.

## Arc Disruption Detection (6 violation types)

| Violation | What it catches | Naive Count |
|-----------|----------------|-------------|
| Element overload | >max elements per stop for phase | 720 |
| Recall in orientation | Callback with nothing to recall | 180 |
| Forward reference | Callback pointing to future stop | 180 |
| Post-reveal prediction | Predictive question after climax | 180 |
| Duration overflow | Element longer than phase allows | 0 |
| Micro-prompt overload | >max micro-prompts for phase | 540 |

## 8 Concept Categories with Contrasts

Each concept has 3 contrast phrases per language for recall callbacks:

| Concept | Example Contrast (EN) |
|---------|---------------------|
| Chiaroscuro | "inverts the contrast — here light dominates" |
| Composition | "breaks the symmetry entirely" |
| Color | "strips the palette to just two tones" |
| Perspective | "flattens the perspective deliberately" |
| Texture | "smooths everything to an almost glassy finish" |
| Movement | "freezes the moment where before there was motion" |
| Light | "reverses the light source entirely" |
| Scale | "shrinks the subject to intimate proportions" |

## 10-Stop Tour Simulation

| Stop | Phase | Title | Concepts |
|------|-------|-------|----------|
| 0 | Orientation | Gallery Entrance Hall | museum-context |
| 1 | Orientation | Ancient Stele Fragment | composition, scale |
| 2 | Rising | Renaissance Madonna | chiaroscuro, perspective |
| 3 | Rising | Baroque Still Life | color, texture, composition |
| 4 | Rising | Romantic Landscape | light, scale, movement |
| 5 | Rising | Impressionist Garden | color, light, texture |
| 6 | Climax | The Night Watch | chiaroscuro, composition, movement, scale |
| 7 | Climax | Abstract Explosion | color, movement, texture |
| 8 | Reflection | Quiet Interior | light, composition, perspective |
| 9 | Reflection | Contemporary Response | scale, movement |

## Fix Required

- **Predictive questions not generated**: Rising stops filled both element slots with micro-prompt + recall callback before the predictive question check. Fixed by alternating: odd-indexed rising stops try predictive questions first, even-indexed try recall callbacks first. This ensures both element types appear while staying within the 2-element-per-stop limit.

## 30-Cycle Results

- **1,260 acceptance tests** run, **1,260 passed** (100%)
- All 7 test categories at 100%: micro-prompts (180/180), recall-callbacks (270/270), predictive-questions (180/180), engagement-memory (270/270), response-timing (180/180), before-after (90/90), hard-fail (90/90)
- **1,530 engagement elements** across 90 runs: 900 micro-prompts, 450 recall callbacks, 180 predictive questions
- **0 arc disruptions** (naive: 1,800)
- Average engagement score: 0.627
- Full EN/ES/HE localization for all templates, prompts, and contrasts

## Files created/modified

- `src/lib/planner/cognitive-engagement-loop.ts` (new)
- `scripts/s28-cognitive-engagement-optimizer.ts` (new)
- `src/lib/planner/index.ts` (updated barrel export)
- `src/lib/planner/planner-main.ts` (updated imports)
- `reports/s28_cognitive_engagement_loop_report.md` (generated)
