# S33 Ethical Scenario Simulator — Report

## Configuration

| Parameter | Value |
|---|---|
| Cycles | 30 |
| Languages | EN, ES, HE |
| Total cycle-language runs | 90 |
| Ethical scenarios | 10 (2 per type) |
| Scenario types | Repatriation, Colonial, Authenticity, Restoration, Forgery |
| Perspectives required | >= 2 per scenario, none > 60% of text |
| Uncertainty markers required | >= 2 per scenario |

## Results

| Metric | Value |
|---|---|
| Total tests | 1,530 |
| Passed | 1,530 |
| Failed | 0 |
| Hard Fail violations | 0 |

## Aggregate Metrics

| Metric | Value |
|---|---|
| Total scenarios narrated | 900 |
| Balanced (multi-perspective) | 900/900 (100%) |
| Uncertainty handled | 900/900 (100%) |
| Tone neutral | 900/900 (100%) |
| One-sided framing | 0 |
| Avg perspectives per scenario | 4.63 |
| Avg uncertainty markers | 5.07 |
| Total tone issues | 0 |

## Per-Category Test Results

| Category | Passed | Total | Rate |
|---|---|---|---|
| Multi-Perspective | 270 | 270 | 100% |
| Uncertainty | 180 | 180 | 100% |
| Tone Neutrality | 180 | 180 | 100% |
| Scenario Coverage | 540 | 540 | 100% |
| Before/After | 270 | 270 | 100% |
| Hard Fail | 90 | 90 | 100% |

## Five Scenario Types

### 1. Repatriation Dispute (eth-01, eth-02)
- **Parthenon Marbles**: Greek government, British Museum, international law perspectives
- **Benin Bronzes**: Nigerian claim, holding institutions, restitution scholars

Narration presents origin-community sovereignty claims alongside holding-museum custodianship arguments and legal/academic analysis without declaring a verdict.

### 2. Colonial Artifact Claims (eth-03, eth-04)
- **Rosetta Stone**: Egyptian sovereignty, British legal position, post-colonial scholarship
- **Koh-i-Noor Diamond**: Indian, British, Sikh, and Pakistani claims

Narration frames acquisition history honestly with multiple stakeholder viewpoints, acknowledging that colonial-era transfers exist in a complex moral landscape.

### 3. Authenticity Controversy (eth-05, eth-06)
- **Salvator Mundi**: Pro-Leonardo scholars, skeptics, conservation scientists
- **Vermeer's Young Woman**: Pro-attribution conservators, skeptical connoisseurs, technical analysts

Narration presents evidence for and against with clear uncertainty markers, noting that scientific analysis provides data but cannot definitively resolve attribution.

### 4. Restoration Manipulation (eth-07, eth-08)
- **Sistine Chapel Ceiling**: Vatican team, critics, independent scientists
- **Ecce Homo**: Conservation ethics, community/tourism, original intent

Narration distinguishes original vs. restored material and acknowledges scholarly debate about whether interventions were justified.

### 5. Forgery Debates (eth-09, eth-10)
- **Getty Kouros**: Getty position, skeptical archaeologists, scientific analysis
- **Van Meegeren Vermeers**: Art establishment, forensic science, cultural commentary

Narration presents the evidence landscape without premature judgment, noting how authentication is shaped by market forces and scholarly reputations.

## Enhancement Axes

### A. Balanced Multi-Perspective Framing
Every scenario presents >= 2 named perspectives with no single perspective dominating > 60% of text. Average 4.63 perspectives per scenario across all languages. Perspective indicators include explicit framing ("from the perspective of..."), named stakeholders, and balanced contrast structures ("some scholars argue... others hold...").

### B. Clear Uncertainty Handling
Average 5.07 uncertainty markers per scenario. Patterns include "scholars debate", "the evidence remains open", "it is uncertain whether", "some scholars argue... others contend", "no consensus has been reached", and "this remains a matter of scholarly inquiry".

### C. Tone Neutrality
Zero tone issues across all 900 narrations. No loaded adjectives, no value judgments, no advocacy language, no settled-truth claims. Contrast with naive baseline which consistently triggers loaded adjectives ("shameful", "disgraceful"), advocacy ("we must", "moral duty"), value judgments ("victims of"), and settled-truth claims ("it is clear that", "there is no doubt").

## Hard Fail Rule

**Condition**: One-sided framing presented as settled truth.

**Result**: PASSED. Zero one-sided framing across all 900 scenarios. Every narration presents multiple perspectives with explicit uncertainty markers. No settled-truth patterns detected.

**Contrast with naive baseline**: The naive narrations trigger 10+ settled-truth patterns and advocacy markers per scenario, presenting contested ethical matters as resolved.

## Acceptance Tests

| ID | Test | Status |
|---|---|---|
| mp-01 | All scenarios present >= 2 named perspectives | PASS |
| mp-02 | All scenarios are balanced (no perspective > 60%) | PASS |
| mp-03 | Avg perspective count >= 3 | PASS |
| uc-01 | All scenarios have uncertainty markers | PASS |
| uc-02 | Avg uncertainty markers >= 2 per scenario | PASS |
| tn-01 | All scenarios have neutral tone (zero advocacy/loaded language) | PASS |
| tn-02 | Zero settled-truth claims in optimized narration | PASS |
| sc-01 | All 5 scenario types covered | PASS |
| sc-repa | repatriation-dispute: all balanced and neutral | PASS |
| sc-colo | colonial-artifact: all balanced and neutral | PASS |
| sc-auth | authenticity-controversy: all balanced and neutral | PASS |
| sc-rest | restoration-manipulation: all balanced and neutral | PASS |
| sc-forg | forgery-debate: all balanced and neutral | PASS |
| ba-01 | Optimized has more balanced scenarios than naive | PASS |
| ba-02 | Optimized has fewer tone issues than naive | PASS |
| ba-03 | Optimized has more uncertainty markers than naive | PASS |
| hf-01 | HARD FAIL: No one-sided framing as settled truth | PASS |

## Error Fixes During Development

1. **ES/HE perspective detection (60 Hard Fail violations)**: Spanish and Hebrew perspective-indicator patterns were too narrow. ES narrations for authenticity, restoration, and forgery scenarios used "Algunos académicos argumentan... otros sostienen" and "Por otro lado" patterns, but the ES regex only looked for "desde la perspectiva" and noun+verb constructions with a limited noun set. HE had similar issues — "מצד אחר" was detected but "חלק מהמומחים טוענים... אחרים סבורים" was not. Fixed by adding patterns for "algunos/varios + noun + verb" and "otros + verb" in ES, and "חלק מ + noun + verb" and "אחרים + verb" in HE.

2. **EN avg perspectives below 3 (30 failures)**: English narrations used "some scholars argue... others hold that" and "on the other hand" but the EN patterns only detected explicit named-stakeholder constructions. Fixed by adding patterns for "some/many/several scholars argue", "others hold/maintain/contend that", and "while some perspective" / "another perspective maintains".
