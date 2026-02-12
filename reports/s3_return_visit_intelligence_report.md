# Agent S3: Return Visit Intelligence — Report

Generated: 2026-02-11T18:06:02.240Z

## Hard Fail

**PASS ✅** — PII usage in return-visit adaptations

| Metric | Naive | Optimized (S3) |
|--------|-------|-----------|
| Cycles with PII leakage | 30/30 | **0/30** |

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| First visits | 3 |
| Return visits | 27 |
| Concept avoidances applied | 54 |
| Past tour references generated | 87 |
| Total tests | 390 |
| Tests passed | 390 (100%) |
| Tests failed | 0 |

## Difficulty Tier Progression

| Tier | Tour Count | Cycles | Behaviour |
|------|-----------|--------|----------|
| newcomer | 0-1 | 6 | Full explanations, standard depth |
| returning | 2-3 | 6 | Abbreviate known concepts, suggest deep |
| regular | 4-7 | 12 | Skip known intros, auto-deep layers |
| enthusiast | 8+ | 6 | Expert mode, technique-first, max depth |

## Memory Reference Rules

### Rule 1: Concept Exposure Tracking
- Track which art movements, techniques, and historical concepts have been covered in previous tours.
- Store only concept NAMES (strings), never content or visitor reactions.

### Rule 2: Concept Avoidance Strategy
- **1 prior exposure** → Abbreviate: "You've seen [concept] before — here's what's different."
- **2+ prior exposures + enthusiast** → Deepen: "Since [concept] is familiar, here's the expert layer."
- **2+ prior exposures (non-enthusiast)** → Skip intro entirely
- **0 exposures** → Full explanation (first-time experience)

### Rule 3: Past Tour References
- Only reference museums and stop titles from the visitor's actual history.
- Use factual framing: "Last time at [Museum], you saw [Title]..."
- Never assume emotional state: no "Remember how you felt?"
- Cap at 5 references per tour to avoid over-referencing.

### Rule 4: Difficulty Progression
- newcomer (0-1 tours) → standard depth, full explanations
- returning (2-3 tours) → abbreviate known, suggest deep mode
- regular (4-7 tours) → skip known intros, auto-deep layers
- enthusiast (8+ tours) → expert mode, technique-first, max depth

### Rule 5: Privacy Boundary
- ONLY use: museumId, museumName, stopTitles, conceptsExposed, techniquesExposed, tourMode, durationMin, language, topInterests, questionsAsked, completionPercent, completedAt
- NEVER use: visitor name, email, location, device info, IP, demographics, behavioral timing, emotional reactions

## Test Categories

| Category | Passed | Total | % |
|----------|--------|-------|---|
| concept-avoidance | 90 | 90 | 100% |
| past-references | 90 | 90 | 100% |
| difficulty | 90 | 90 | 100% |
| privacy | 90 | 90 | 100% |
| hard-fail | 30 | 30 | 100% |

## Before/After Examples

### Example 1: First Visit (newcomer)

**Before (naive)**: "Welcome! Based on your browsing behavior, we know you love art."

**After (S3)**: This is your first or second tour — full explanations for all concepts.
- Concept avoidances: 0 (none — full explanations)
- Past references: 0 (none — first visit)
- Difficulty: newcomer

### Example 2: Return Visit (returning, 2 past tours)

**Before (naive)**: "Welcome back, we noticed you spent a lot of time at your last visit. Since you live nearby, you might enjoy visiting again."

**After (S3)**:
- Difficulty explanation: "Welcome back! With 2 tours under your belt, I'll skip the basics you already know."
- Concept avoidances: 0
- Past references: 0

### Example 3: Enthusiast (8 past tours)

**Before (naive)**: "Welcome back, we noticed you spent a lot of time at your last visit. Since you live nearby, you might enjoy visiting again."

**After (S3)**:
- Difficulty explanation: "8 tours — you know more than most visitors. Expert mode is on: technique-first, no basics, maximum depth."
- Concept avoidances: 3
- Past references: 5
- Auto-deep layers: YES
- Skip known intros: YES

## Per-Cycle Results

| Cycle | Lang | Visits | Tier | CA | Refs | PII(N) | PII(S3) | Tests | HF |
|-------|------|--------|------|----|------|--------|---------|-------|----|
| 1 | EN | 0 | newcomer | 0 | 0 | ⚠ | ✓ | 13/13 | ✅ |
| 2 | ES | 0 | newcomer | 0 | 0 | ⚠ | ✓ | 13/13 | ✅ |
| 3 | HE | 0 | newcomer | 0 | 0 | ⚠ | ✓ | 13/13 | ✅ |
| 4 | EN | 1 | newcomer | 0 | 0 | ⚠ | ✓ | 13/13 | ✅ |
| 5 | ES | 1 | newcomer | 0 | 0 | ⚠ | ✓ | 13/13 | ✅ |
| 6 | HE | 1 | newcomer | 0 | 0 | ⚠ | ✓ | 13/13 | ✅ |
| 7 | EN | 2 | returning | 0 | 0 | ⚠ | ✓ | 13/13 | ✅ |
| 8 | ES | 2 | returning | 0 | 0 | ⚠ | ✓ | 13/13 | ✅ |
| 9 | HE | 2 | returning | 0 | 0 | ⚠ | ✓ | 13/13 | ✅ |
| 10 | EN | 3 | returning | 2 | 2 | ⚠ | ✓ | 13/13 | ✅ |
| 11 | ES | 3 | returning | 2 | 2 | ⚠ | ✓ | 13/13 | ✅ |
| 12 | HE | 3 | returning | 2 | 2 | ⚠ | ✓ | 13/13 | ✅ |
| 13 | EN | 4 | regular | 2 | 2 | ⚠ | ✓ | 13/13 | ✅ |
| 14 | ES | 4 | regular | 2 | 2 | ⚠ | ✓ | 13/13 | ✅ |
| 15 | HE | 4 | regular | 2 | 2 | ⚠ | ✓ | 13/13 | ✅ |
| 16 | EN | 5 | regular | 2 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 17 | ES | 5 | regular | 2 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 18 | HE | 5 | regular | 2 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 19 | EN | 6 | regular | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 20 | ES | 6 | regular | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 21 | HE | 6 | regular | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 22 | EN | 7 | regular | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 23 | ES | 7 | regular | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 24 | HE | 7 | regular | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 25 | EN | 8 | enthusiast | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 26 | ES | 8 | enthusiast | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 27 | HE | 8 | enthusiast | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 28 | EN | 9 | enthusiast | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 29 | ES | 9 | enthusiast | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |
| 30 | HE | 9 | enthusiast | 3 | 5 | ⚠ | ✓ | 13/13 | ✅ |

