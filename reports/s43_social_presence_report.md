# S43 Social Presence & Group Dynamics Engine — Optimization Report

## Configuration

| Parameter | Value |
|---|---|
| Cycles | 30 |
| Compositions per cycle | 5 |
| Languages | EN, ES, HE (rotating) |
| Tests per cycle | 14 |
| Total tests | 420 |
| Stops per tour | 7 |

### Group Compositions

| Composition | Size | Members | Key Dynamics |
|---|---|---|---|
| couple | 2 | Partner A + Partner B | Balanced engagement, shared reflection, intimacy |
| parent-kids | 3 | Parent + Child(8) + Child(11) | Age variance, attention redirection, abstraction guard |
| three-friends | 3 | Friend A + Friend B + Friend C | Democratic engagement, rotating prompts, social energy |
| professor-student | 2 | Professor (0.95) + Student (0.30) | Intellectual scaffolding, mixed expertise |
| mixed-language | 2 | English Speaker + Spanish Speaker | Bilingual bridging, code-switching |

## Architecture

### Measurement Axes

1. **Pronoun Consistency** — Multi-language singular vs plural detection. Singular markers (e.g., "just you", "you alone", "tú solo", "אתה לבד") are flagged as violations in group contexts. Plural markers (e.g., "together", "each of you", "juntos", "ביחד") are counted for consistency ratio.

2. **Shared vs Individual Prompts** — Prompts classified as `shared` (whole group), `individual` (one member), `turn-taking` (rotating between members), or `redirection` (attention shift for kids). Distribution tracked per-member.

3. **Question Distribution Balance** — Per-member prompt counts measured with imbalance metric: `(max - min) / max`. Threshold < 0.6 ensures no member is systematically excluded.

4. **Attention Redirection** — Kid-addressed stops include redirection cues (e.g., "Kids, look over here!", "Niños, miren aquí!"). Minimum frequency enforced every 2 stops.

5. **Intellectual Scaffolding** — Mixed-expertise groups (professor-student) get scaffolding markers: "in plain language", "from instinct", "without jargon", etc. Minimum 3 markers per tour.

### Enhancement Mechanisms

- **Singular → Shared Conversion**: All group narration pools use plural addressing ("you both", "between you", "each of you") instead of solo's singular forms
- **Rotating Engagement**: Turn-taking cues alternate between members at every other stop
- **Turn-Taking Cues**: Explicit rotation signals ("Now it is the other's turn", "Let someone else weigh in")
- **Abstraction Adjustment**: Kids mode ceiling (< 0.4) prevents abstract overload; parent gets separate adult-level prompts

### Structural Divergence from Solo

Four-axis divergence measurement (each weighted 0.25):
- Shared prompt ratio delta
- Pronoun profile delta (plural ratio)
- Turn-taking presence delta
- Attention redirection delta

Minimum 30% combined divergence required.

## Results

### Summary
- **420/420 tests passed (100%)**
- **0 Hard Fail violations**
- **All compositions structurally diverge from solo mode**

### Composition Profiles (30-cycle averages)

| Composition | Plural% | Shared | TurnTaking | Redirections | Scaffolding | Solo Divergence |
|---|---|---|---|---|---|---|
| couple | 100% | 4.7 | 2.3 | 0.0 | 0.0 | 52% |
| parent-kids | 100% | 3.5 | 3.5 | 3.5 | 0.0 | 67% |
| three-friends | 100% | 4.7 | 9.3 | 0.0 | 0.0 | 44% |
| professor-student | 100% | 2.3 | 4.7 | 0.0 | 33.7 | 44% |
| mixed-language | 100% | 7.0 | 0.0 | 0.0 | 0.0 | 61% |

### Test Matrix

| ID | Category | Result | Test |
|---|---|---|---|
| pr-01 | pronoun | 30/30 | All group modes use plural addressing (no singular violations) |
| pr-02 | pronoun | 30/30 | Plural pronoun ratio > 80% for all group modes |
| pm-01 | prompt | 30/30 | All compositions have shared prompts |
| pm-02 | prompt | 30/30 | Question distribution imbalance < 0.6 |
| pm-03 | prompt | 30/30 | Turn-taking prompts present in all compositions |
| kd-01 | kids | 30/30 | Kids mode has attention redirections |
| kd-02 | kids | 30/30 | Kids mode abstraction within ceiling (< 0.4) |
| sc-01 | scaffolding | 30/30 | Professor-student mode has scaffolding markers (>= 3) |
| sc-02 | scaffolding | 30/30 | Expertise gap is bridged with scaffolding |
| dv-01 | divergence | 30/30 | All group modes structurally diverge from solo (>= 30%) |
| dv-02 | divergence | 30/30 | Each composition has distinct adaptation profile |
| hf-01 | hard-fail | 30/30 | No singular addressing in plural context |
| hf-02 | hard-fail | 30/30 | No overloading children with abstraction |
| hf-03 | hard-fail | 30/30 | Group mode not identical to solo mode |

## Error Fixes During Optimization

### Fix 1: Mixed-language EN text triggered singular pronoun detection

**Problem**: Mixed-language narration pool text "Share one word in your own language" matched the singular pattern `\byour own\b`, triggering Hard Fail hf-01 on all EN cycles (10/30).

**Root Cause**: The singular pronoun pattern `\byour own\b` was too broad — it caught "your own language" (a bilingual instruction) alongside genuinely singular forms like "your own eye", "your own reading".

**Fix**: Narrowed the singular pattern to `\byour own (?:eye|reading|reaction|verdict|opinion|attention|time)\b` — matching only phrases that imply solitary experience, not language-related instructions.

### Fix 2: Distribution imbalance always 1.0 due to Math.min fallback

**Problem**: `Math.min(...memberCounts, 0)` always included `0` as a candidate value, so even when all members had equal prompt counts (e.g., [7, 7]), `minMember` was 0, making imbalance = `(7-0)/7 = 1.0`. This failed pm-02 on all 30 cycles.

**Root Cause**: The `, 0` and `, 1` arguments in `Math.min`/`Math.max` were intended as defaults for empty arrays, but JavaScript's spread operator includes them alongside real values.

**Fix**: Changed to conditional: `memberCounts.length > 0 ? Math.min(...memberCounts) : 0`, ensuring the fallback is only used when the array is truly empty.

## Key Design Decisions

1. **Per-composition narration pools**: Each group type has its own complete narration pool (orientation, rising, climax, reflection × 3 languages) rather than transforming solo text. This ensures natural group addressing, not bolted-on plurals.

2. **Prompt rotation**: Prompts rotate through composition-specific templates, ensuring different members are addressed at different stops. Turn-taking cues appear at alternating stops.

3. **Kids protection**: Abstraction ceiling (0.4) prevents child-addressed stops from containing academic language. Parent gets separate adult-level prompts for depth while kids engage with concrete tasks (counting, pointing, spotting).

4. **Scaffolding bridge**: Professor-student mode explicitly addresses both roles with different expectations ("describe in plain language" vs "add one historical layer"), bridging the expertise gap without condescending to either.

5. **Bilingual bridging**: Mixed-language text includes parallel phrases in both EN and ES separated by `/`, modeling natural code-switching in multilingual group contexts.
