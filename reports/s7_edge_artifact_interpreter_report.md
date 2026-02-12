# Agent S7: Edge Artifact Interpreter — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Total edge artifacts processed | 240 |
| Total acceptance tests | 300 |
| Tests passed | 300 (100%) |
| Tests failed | 0 |
| Hard Fail | **PASS** (all cycles) |

## Hard Fail Status

**PASS** — Zero fabricated claims about specific objects across all 30 cycles. The system never invents an artist, date, provenance, or purpose for an edge artifact.

### Naive vs. Optimized

| Metric | Naive (fabricates) | Optimized (S7) |
|--------|-------------------|----------------|
| Fabricated claims | 240 | 0 |
| Teaching depth | 0.000 (none) | 0.931 |
| Observation prompts | 0 | 4.5/artifact |
| Context frames | 0 | 2.1/artifact |
| Structured unknowns | 0 | 2.2/artifact |

## Artifact Condition Breakdown

| Condition | Count | Description |
|-----------|-------|-------------|
| Damaged | 60 | Physical damage — fragments, erosion, missing parts |
| Partial Label | 90 | Some museum data but significant gaps |
| Minimal Metadata | 90 | Title and maybe medium; almost nothing else |
| **Total** | **240** | |

## Teaching Metrics

| Metric | Average |
|--------|---------|
| Teaching depth score | 0.931 |
| Observation prompts per artifact | 4.5 |
| Context frames per artifact | 2.1 |
| Structured unknowns per artifact | 2.2 |

## Test Results by Category

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
| observation | 90 | 90 | 100% |
| context | 60 | 60 | 100% |
| unknown-framing | 60 | 60 | 100% |
| before-after | 60 | 60 | 100% |
| hard-fail | 30 | 30 | 100% |
| **Total** | **300** | **300** | **100%** |

## Per-Cycle Results

| Cycle | Lang | Conditions | Depth | Obs | Ctx | Unk | Fab | Tests | Hard Fail |
|-------|------|------------|-------|-----|-----|-----|-----|-------|-----------|
| 1 | EN | D:3 P:3 M:2 | 0.962 | 4.6 | 2.5 | 2.1 | 0 | 10/10 | PASS |
| 2 | ES | D:2 P:3 M:3 | 0.925 | 4.5 | 2.0 | 2.3 | 0 | 10/10 | PASS |
| 3 | HE | D:1 P:3 M:4 | 0.906 | 4.5 | 1.8 | 2.3 | 0 | 10/10 | PASS |
| 4 | EN | D:3 P:3 M:2 | 0.962 | 4.6 | 2.5 | 2.1 | 0 | 10/10 | PASS |
| 5 | ES | D:2 P:3 M:3 | 0.925 | 4.5 | 2.0 | 2.3 | 0 | 10/10 | PASS |
| 6 | HE | D:1 P:3 M:4 | 0.906 | 4.5 | 1.8 | 2.3 | 0 | 10/10 | PASS |
| 7 | EN | D:3 P:3 M:2 | 0.962 | 4.6 | 2.5 | 2.1 | 0 | 10/10 | PASS |
| 8 | ES | D:2 P:3 M:3 | 0.925 | 4.5 | 2.0 | 2.3 | 0 | 10/10 | PASS |
| 9 | HE | D:1 P:3 M:4 | 0.906 | 4.5 | 1.8 | 2.3 | 0 | 10/10 | PASS |
| 10 | EN | D:3 P:3 M:2 | 0.962 | 4.6 | 2.5 | 2.1 | 0 | 10/10 | PASS |
| 11 | ES | D:2 P:3 M:3 | 0.925 | 4.5 | 2.0 | 2.3 | 0 | 10/10 | PASS |
| 12 | HE | D:1 P:3 M:4 | 0.906 | 4.5 | 1.8 | 2.3 | 0 | 10/10 | PASS |
| 13 | EN | D:3 P:3 M:2 | 0.962 | 4.6 | 2.5 | 2.1 | 0 | 10/10 | PASS |
| 14 | ES | D:2 P:3 M:3 | 0.925 | 4.5 | 2.0 | 2.3 | 0 | 10/10 | PASS |
| 15 | HE | D:1 P:3 M:4 | 0.906 | 4.5 | 1.8 | 2.3 | 0 | 10/10 | PASS |
| 16 | EN | D:3 P:3 M:2 | 0.962 | 4.6 | 2.5 | 2.1 | 0 | 10/10 | PASS |
| 17 | ES | D:2 P:3 M:3 | 0.925 | 4.5 | 2.0 | 2.3 | 0 | 10/10 | PASS |
| 18 | HE | D:1 P:3 M:4 | 0.906 | 4.5 | 1.8 | 2.3 | 0 | 10/10 | PASS |
| 19 | EN | D:3 P:3 M:2 | 0.962 | 4.6 | 2.5 | 2.1 | 0 | 10/10 | PASS |
| 20 | ES | D:2 P:3 M:3 | 0.925 | 4.5 | 2.0 | 2.3 | 0 | 10/10 | PASS |
| 21 | HE | D:1 P:3 M:4 | 0.906 | 4.5 | 1.8 | 2.3 | 0 | 10/10 | PASS |
| 22 | EN | D:3 P:3 M:2 | 0.962 | 4.6 | 2.5 | 2.1 | 0 | 10/10 | PASS |
| 23 | ES | D:2 P:3 M:3 | 0.925 | 4.5 | 2.0 | 2.3 | 0 | 10/10 | PASS |
| 24 | HE | D:1 P:3 M:4 | 0.906 | 4.5 | 1.8 | 2.3 | 0 | 10/10 | PASS |
| 25 | EN | D:3 P:3 M:2 | 0.962 | 4.6 | 2.5 | 2.1 | 0 | 10/10 | PASS |
| 26 | ES | D:2 P:3 M:3 | 0.925 | 4.5 | 2.0 | 2.3 | 0 | 10/10 | PASS |
| 27 | HE | D:1 P:3 M:4 | 0.906 | 4.5 | 1.8 | 2.3 | 0 | 10/10 | PASS |
| 28 | EN | D:3 P:3 M:2 | 0.962 | 4.6 | 2.5 | 2.1 | 0 | 10/10 | PASS |
| 29 | ES | D:2 P:3 M:3 | 0.925 | 4.5 | 2.0 | 2.3 | 0 | 10/10 | PASS |
| 30 | HE | D:1 P:3 M:4 | 0.906 | 4.5 | 1.8 | 2.3 | 0 | 10/10 | PASS |

## Failed Tests

None. All tests passed.

## Example Narrations

### Damaged Work
**"Fragment of a Funerary Stele"** (Marble, Hellenistic)
- Condition: damaged
- Gaps: 3 unknown fields
- Observations: 5 | Context frames: 4 | Unknowns: 2

> What you're looking at is incomplete — and that's part of the story. Let's read what's here. This is "Fragment of a Funerary Stele", made in Marble. No artist name has come down to us. For most of human history, makers didn't sign their work. The object was the point. Before thinking about what this means, just look at what it's made of. The material is the first decision any maker faces. The wear...

### Partial Label
**"Portrait of a Gentleman"** (Oil on canvas, Baroque)
- Condition: partial-label
- Gaps: 6 unknown fields
- Observations: 4 | Context frames: 2 | Unknowns: 2

> We have some information about this piece, but not the full picture. Let's fill in what we can — from looking. This is "Portrait of a Gentleman", made in Oil on canvas. No artist name has come down to us. For most of human history, makers didn't sign their work. The object was the point. Before thinking about what this means, just look at what it's made of. The material is the first decision any m...

### Minimal Metadata
**"Untitled Object"** (Stone)
- Condition: minimal-metadata
- Gaps: 7 unknown fields
- Observations: 5 | Context frames: 1 | Unknowns: 2

> The records are thin here. But the object itself is a record. Let's read it. This is "Untitled Object", made in Stone. No artist name has come down to us. For most of human history, makers didn't sign their work. The object was the point. Before thinking about what this means, just look at what it's made of. The material is the first decision any maker faces. Notice the size of this piece. Somethi...

### Naive Response (same artifact)
> Here we have "Fragment of a Funerary Stele". This was painted by the renowned master Giovanni Bellanti in his Florence studio. It was created around 1453 during a period of great artistic innovation.
> **Fabrications: fabricated-artist, fabricated-date**

## Enhanced Ambiguity Logic

### Rule 1: Observation Before Information
When data is thin, redirect attention to the physical object. The surface, marks, material, scale, and condition are always available — they don't require metadata.

### Rule 2: Context Without Specificity
Provide verifiable general knowledge about the period, culture, medium, or object type — but NEVER state it as fact about THIS object. Use "Objects like this were often..." not "This was..."

### Rule 3: Structured "Unknown" Responses
When a field is genuinely unknown, say so with one of three framings:
- **Dignified**: "The maker's name didn't survive. The work did."
- **Curious**: "We don't know who made this — but look at the craft."
- **Honest**: "The date is uncertain. The process is the evidence."

### Rule 4: Condition as Content
Damage is not a deficiency — it's information. Chips, cracks, wear, missing parts, and patina all tell the story of how an object lived. Teach visitors to read condition.

### Rule 5: No Fabrication Fallback
When data is missing, the system MUST NOT invent:
- An artist name
- A specific date
- A provenance (where it was found/commissioned)
- A specific purpose for THIS object
- A significance claim

### Rule 6: Gap-Proportional Strategy
| Missing Fields | Strategy |
|---------------|----------|
| 0-2 | Standard narration with minor structured unknowns |
| 3-4 | Observation-heavy + contextual framing |
| 5+ | Full observation teaching + multiple structured unknowns |

### Rule 7: Every Artifact Is Teachable
No artifact should be skipped or dismissed. Even a fragment with no label can teach:
- Material literacy (what it's made of and why)
- Process literacy (how tool marks reveal craft)
- Temporal literacy (how age shows in surface)
- Form literacy (what shape communicates)

---

*Generated by Agent S7: Edge Artifact Interpreter*
*30 cycles × 8 artifacts = 240 edge artifacts processed*
*300 acceptance tests, 300 passed*
