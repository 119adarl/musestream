# Agent S6: Authority Calibration — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Total segments scanned | 240 |
| Total acceptance tests | 330 |
| Tests passed | 330 (100%) |
| Tests failed | 0 |
| Hard Fail | **PASS** (all cycles) |
| Total calibration adjustments | 1690 |

## Hard Fail Status

**PASS** — No segment has ≥3 authority violations after calibration across all 30 cycles.

### Naive vs. Calibrated

| Metric | Naive (no calibration) | Calibrated (S6) |
|--------|----------------------|-----------------|
| Total violations | 1620 | 70 |
| Segments ≥3 violations | 240 | 0 |
| Avg human voice score | 0.419 | 0.459 |

## Violation Breakdown Before/After

| Violation Type | Before | After | Reduction |
|---------------|--------|-------|-----------|
| Over-assertion | 540 | 30 | -510 (94%) |
| Weak hedging | 480 | 40 | -440 (92%) |
| Institutional mimicry | 600 | 0 | -600 (100%) |
| **Total** | **1620** | **70** | **-1550 (96%)** |

## Human Voice Score

| Metric | Before | After |
|--------|--------|-------|
| Average human voice score | 0.419 | 0.459 |
| Score interpretation | Moderate | Moderate — approaching natural |

## Adjustment Breakdown

| Adjustment Type | Count | Description |
|----------------|-------|-------------|
| humanize-language | 600 | Replaced catalog-speak with conversational language |
| soften-assertion | 540 | Removed absolutes, softened superlatives |
| strengthen-hedge | 480 | Collapsed double hedges, removed self-deprecation |
| add-first-person | 70 | Added first-person voice opening |
| **Total** | **1690** | |

## Test Results by Category

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
| detection | 90 | 90 | 100% |
| calibration | 120 | 120 | 100% |
| human-voice | 60 | 60 | 100% |
| before-after | 30 | 30 | 100% |
| hard-fail | 30 | 30 | 100% |
| **Total** | **330** | **330** | **100%** |

## Per-Cycle Results

| Cycle | Lang | Violations | Human Voice | Exceeding | Adjustments | Tests | Hard Fail |
|-------|------|------------|-------------|-----------|-------------|-------|-----------|
| 1 | EN | 66 → 4 | 0.756 → 0.813 | 8 → 0 | 66 | 11/11 | PASS |
| 2 | ES | 48 → 3 | 0.188 → 0.250 | 8 → 0 | 52 | 11/11 | PASS |
| 3 | HE | 48 → 0 | 0.313 → 0.313 | 8 → 0 | 51 | 11/11 | PASS |
| 4 | EN | 66 → 4 | 0.756 → 0.813 | 8 → 0 | 66 | 11/11 | PASS |
| 5 | ES | 48 → 3 | 0.188 → 0.250 | 8 → 0 | 52 | 11/11 | PASS |
| 6 | HE | 48 → 0 | 0.313 → 0.313 | 8 → 0 | 51 | 11/11 | PASS |
| 7 | EN | 66 → 4 | 0.756 → 0.813 | 8 → 0 | 66 | 11/11 | PASS |
| 8 | ES | 48 → 3 | 0.188 → 0.250 | 8 → 0 | 52 | 11/11 | PASS |
| 9 | HE | 48 → 0 | 0.313 → 0.313 | 8 → 0 | 51 | 11/11 | PASS |
| 10 | EN | 66 → 4 | 0.756 → 0.813 | 8 → 0 | 66 | 11/11 | PASS |
| 11 | ES | 48 → 3 | 0.188 → 0.250 | 8 → 0 | 52 | 11/11 | PASS |
| 12 | HE | 48 → 0 | 0.313 → 0.313 | 8 → 0 | 51 | 11/11 | PASS |
| 13 | EN | 66 → 4 | 0.756 → 0.813 | 8 → 0 | 66 | 11/11 | PASS |
| 14 | ES | 48 → 3 | 0.188 → 0.250 | 8 → 0 | 52 | 11/11 | PASS |
| 15 | HE | 48 → 0 | 0.313 → 0.313 | 8 → 0 | 51 | 11/11 | PASS |
| 16 | EN | 66 → 4 | 0.756 → 0.813 | 8 → 0 | 66 | 11/11 | PASS |
| 17 | ES | 48 → 3 | 0.188 → 0.250 | 8 → 0 | 52 | 11/11 | PASS |
| 18 | HE | 48 → 0 | 0.313 → 0.313 | 8 → 0 | 51 | 11/11 | PASS |
| 19 | EN | 66 → 4 | 0.756 → 0.813 | 8 → 0 | 66 | 11/11 | PASS |
| 20 | ES | 48 → 3 | 0.188 → 0.250 | 8 → 0 | 52 | 11/11 | PASS |
| 21 | HE | 48 → 0 | 0.313 → 0.313 | 8 → 0 | 51 | 11/11 | PASS |
| 22 | EN | 66 → 4 | 0.756 → 0.813 | 8 → 0 | 66 | 11/11 | PASS |
| 23 | ES | 48 → 3 | 0.188 → 0.250 | 8 → 0 | 52 | 11/11 | PASS |
| 24 | HE | 48 → 0 | 0.313 → 0.313 | 8 → 0 | 51 | 11/11 | PASS |
| 25 | EN | 66 → 4 | 0.756 → 0.813 | 8 → 0 | 66 | 11/11 | PASS |
| 26 | ES | 48 → 3 | 0.188 → 0.250 | 8 → 0 | 52 | 11/11 | PASS |
| 27 | HE | 48 → 0 | 0.313 → 0.313 | 8 → 0 | 51 | 11/11 | PASS |
| 28 | EN | 66 → 4 | 0.756 → 0.813 | 8 → 0 | 66 | 11/11 | PASS |
| 29 | ES | 48 → 3 | 0.188 → 0.250 | 8 → 0 | 52 | 11/11 | PASS |
| 30 | HE | 48 → 0 | 0.313 → 0.313 | 8 → 0 | 51 | 11/11 | PASS |

## Failed Tests

None. All tests passed.

## Tone Calibration Rules

### Rule 1: No Absolute Superlatives
- **Detect**: "the greatest ever", "without doubt", "undoubtedly", "everyone agrees"
- **Calibrate**: Remove the absolute qualifier or replace with bounded claim
- **Example**: "the greatest painting ever created" → "a remarkable painting"
- **Why**: A guide who claims absolutes loses credibility. Visitors sense overreach.

### Rule 2: Single Hedge Only
- **Detect**: Double/triple qualifiers: "perhaps possibly", "sort of kind of", "maybe perhaps"
- **Calibrate**: Collapse to single hedge or remove entirely
- **Example**: "I think maybe perhaps this is compelling" → "I think this is compelling"
- **Why**: Stacking hedges sounds nervous. One qualifier shows appropriate humility.

### Rule 3: No Self-Deprecation
- **Detect**: "I'm not sure", "I'm no expert", "you probably know more"
- **Calibrate**: Remove — the guide should sound knowledgeable
- **Example**: "I'm no expert, but this seems important" → "This is important"
- **Why**: Visitors chose a guided tour because they want confident guidance.

### Rule 4: No Catalog-Speak
- **Detect**: "seminal work", "oeuvre", "the viewer is compelled", "paradigmatic shift"
- **Calibrate**: Replace with conversational equivalent
- **Example**: "This seminal work exemplifies the paradigmatic shift" → "This piece shows us something about the change"
- **Why**: Museum labels inform. Guides connect. Different voice, different job.

### Rule 5: No Critical Theory Language
- **Detect**: "interrogates the notion", "problematizes", "deconstructs", "subverts the construct"
- **Calibrate**: Replace with plain observation: "questions the idea"
- **Example**: "This work interrogates the notion of identity" → "This piece questions the idea of identity"
- **Why**: Academic language creates distance. Guides should close that gap.

### Rule 6: Direct Address Over Passive Voice
- **Detect**: "the viewer is invited to", "the spectator is drawn to", "the observer is compelled"
- **Calibrate**: Use direct address: "Look at...", "Notice how..."
- **Example**: "The viewer is invited to consider" → "Look at this and consider"
- **Why**: "The viewer" is third-person. The visitor is standing right there.

### Rule 7: First-Person Presence Required
- **Detect**: Absence of I/me/my, no first-person observations
- **Calibrate**: Add natural first-person opening when voice score is low
- **Example**: (Academic opening) → "Here's what I notice — " + (observation)
- **Why**: The guide's personal response models how to look at art.

### Rule 8: Confidence Without Arrogance
- **Detect**: "it is a fact that", "it is proven", "it is certain"
- **Calibrate**: Remove meta-certainty markers and just state the fact
- **Example**: "It is a fact that Van Gogh painted this in 1889" → "Van Gogh painted this in 1889"
- **Why**: Facts don't need announcement. The statement itself carries authority.

---

*Generated by Agent S6: Authority Calibration*
*30 cycles × 8 segments = 240 segments scanned*
*330 acceptance tests, 330 passed*
