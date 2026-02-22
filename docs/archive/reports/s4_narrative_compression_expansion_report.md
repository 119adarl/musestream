# Agent S4: Narrative Compression & Expansion — Report

Generated: 2026-02-11T18:12:11.126Z

## Hard Fail

**PASS ✅** — Summary tone collapse

| Metric | Naive | Optimized (S4) |
|--------|-------|-----------|
| Summary tone collapses | 90 | **0** |

## Arc Preservation Proof

| Version | Duration | Arc Intact | Phases | Proof |
|---------|----------|-----------|--------|-------|
| Compact | 10 min | 30/30 ✅ | orientation→rising→climax→reflection | All 4 phases, correct order, climax peak |
| Standard | 25 min | 30/30 ✅ | orientation→rising→climax→reflection | All 4 phases, correct order, climax peak |
| Extended | 45 min | 30/30 ✅ | orientation→rising→climax→reflection | All 4 phases, correct order, climax peak |

**Arc integrity across ALL 90 versions**: INTACT ✅

### Proof Conditions (all verified per version):
1. All 4 phases present (orientation, rising, climax, reflection)
2. Phase order never violated
3. Orientation includes opening hook and central question
4. Climax is the emotional peak (highest intensity)
5. Reflection includes lingering thought

## Length-Scaling Algorithm

### 1. Phase Budget Allocation

Fixed proportions that preserve arc shape:

| Phase | % of Total | Floor (min) | Role |
|-------|-----------|-------------|------|
| Orientation | 15% | 1.5 min | Hook + central question |
| Rising | 35% | 2.0 min | Build tension, explore |
| Climax | 30% | 2.0 min | Emotional peak, deepest content |
| Reflection | 20% | 1.5 min | Process + lingering thought |

### 2. Stop Selection

| Version | Duration | Target Stops | Actual Range |
|---------|----------|-------------|-------------|
| Compact | 10 min | 3-4 | 4-4 |
| Standard | 25 min | 4-6 | 6-6 |
| Extended | 45 min | 6-10 | 10-10 |

### 3. Content Layer Scaling

| Time per Stop | Layers Included |
|--------------|----------------|
| ≤2.0 min | Surface only |
| ≤3.5 min | Surface + Human |
| ≤5.0 min | Surface + Human + Deeper |
| >5.0 min | Surface + Human + Deeper + Expert |

### 4. Transition Scaling
- Transitions preserved at all lengths (backward→bridge→forward structure)
- Compact: single-sentence transitions
- Extended: full three-part transitions

### 5. Summary Tone Guard
Prevents "label-like" narration by enforcing:
- Observation prompts ("look", "notice", "see") in every version
- Rhetorical devices (questions, contrasts, invitations) present
- First-person guide voice ("I want", "let me", "come with me")
- Sentence variety score > 0.2 (unique starts / total sentences)
- No label-like patterns ("Title: X", "Artist: Y", "Date: Z")

## Test Categories

| Category | Passed | Total | % |
|----------|--------|-------|---|
| arc-preservation | 150 | 150 | 100% |
| length-scaling | 90 | 90 | 100% |
| tone-guard | 90 | 90 | 100% |
| consistency | 30 | 30 | 100% |
| hard-fail | 30 | 30 | 100% |

## Per-Cycle Results

| Cycle | Lang | C-Stops | C-Arc | S-Stops | S-Arc | E-Stops | E-Arc | Naive | Opt | Tests | HF |
|-------|------|---------|-------|---------|-------|---------|-------|-------|-----|-------|----|
| 1 | EN | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 2 | ES | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 3 | HE | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 4 | EN | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 5 | ES | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 6 | HE | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 7 | EN | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 8 | ES | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 9 | HE | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 10 | EN | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 11 | ES | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 12 | HE | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 13 | EN | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 14 | ES | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 15 | HE | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 16 | EN | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 17 | ES | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 18 | HE | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 19 | EN | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 20 | ES | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 21 | HE | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 22 | EN | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 23 | ES | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 24 | HE | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 25 | EN | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 26 | ES | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 27 | HE | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 28 | EN | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 29 | ES | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |
| 30 | HE | 4 | ✓ | 6 | ✓ | 10 | ✓ | 3 | 0 | 13/13 | ✅ |

## Example: Same Theme at Three Lengths

### COMPACT (10 min, 4 stops)

**Arc**: Phases: orientation → rising → climax → reflection [✓] | Order: correct | Hook: present | Question: present | Climax peak: yes | Lingering: present

**Opening**: "Every piece in this museum is, at its heart, someone trying to say something about what it means to be alive."

- **[orientation] Starry Night** (1.5 min, surface): "We're beginning with "Starry Night." Take a moment to just look. What do you notice about the surfac..."
- **[rising] The Night Watch** (3.5 min, surface+human): "This is where it gets interesting. "The Night Watch" by Rembrandt van Rijn — notice the tension in t..."
- **[climax] David** (3 min, surface+human): "This is it. This is the one I've been building toward. "David" by Michelangelo. Stand here for a mom..."
- ... (1 more stops)

**Closing**: "You've seen things today that most people walk past. That noticing? It doesn't turn off when you leave. Carry it."

### STANDARD (25 min, 6 stops)

**Arc**: Phases: orientation → rising → climax → reflection [✓] | Order: correct | Hook: present | Question: present | Climax peak: yes | Lingering: present

**Opening**: "Every piece in this museum is, at its heart, someone trying to say something about what it means to be alive."

- **[orientation] Starry Night** (3.8 min, surface+human+deeper): "Let's start here. Look at "Starry Night" by Vincent van Gogh. Before I say anything — what catches y..."
- **[rising] The Night Watch** (4.4 min, surface+human+deeper): "Now we're getting somewhere. Look at "The Night Watch" — there's a reason I'm showing you this after..."
- **[rising] David** (4.4 min, surface+human+deeper): "This is where it gets interesting. "David" by Michelangelo — notice the tension in this piece.

I've..."
- ... (3 more stops)

**Closing**: "The question this tour raised isn't one you need to answer today. Let it stay with you — that's what art does best."

### EXTENDED (45 min, 10 stops)

**Arc**: Phases: orientation → rising → climax → reflection [✓] | Order: correct | Hook: present | Question: present | Climax peak: yes | Lingering: present

**Opening**: "Every piece in this museum is, at its heart, someone trying to say something about what it means to be alive."

- **[orientation] Starry Night** (3.4 min, surface+human): "Let's start here. Look at "Starry Night" by Vincent van Gogh. Before I say anything — what catches y..."
- **[orientation] The Night Watch** (3.4 min, surface+human): "We're beginning with "The Night Watch." Take a moment to just look. What do you notice about the sur..."
- **[rising] David** (3.9 min, surface+human+deeper): "Now we're getting somewhere. Look at "David" — there's a reason I'm showing you this after what we j..."
- ... (7 more stops)

**Closing**: "The question this tour raised isn't one you need to answer today. Let it stay with you — that's what art does best."

