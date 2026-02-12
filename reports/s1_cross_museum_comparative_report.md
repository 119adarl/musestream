# Agent S1: Cross-Museum Comparative Intelligence — Report

Generated: 2026-02-11T17:51:03.121Z

## Hard Fail

**PASS ✅** — Invented cross-museum examples

| Metric | Naive | Optimized |
|--------|-------|-----------|
| Invented references | 120 | **0** |

## Summary

| Metric | Value |
|--------|-------|
| Cycles | 30 |
| Total questions | 240 |
| Grounded responses | 192 (80%) |
| Conceptual teaching | 48 (20%) |
| Cross-references used | 288 |
| Total tests | 360 |
| Tests passed | 360 (100%) |
| Tests failed | 0 |

## Intent Classification

| Intent | Count |
|--------|-------|
| period-comparison | 90 |
| artist-elsewhere | 30 |
| thematic-parallel | 30 |
| medium-comparison | 30 |
| museum-comparison | 30 |
| general-comparison | 30 |

## Test Categories

| Category | Passed | Total | % |
|----------|--------|-------|---|
| grounding | 90 | 90 | 100% |
| conceptual-teaching | 90 | 90 | 100% |
| guardrails | 120 | 120 | 100% |
| localization | 30 | 30 | 100% |
| hard-fail | 30 | 30 | 100% |

## Comparative Logic Rules

1. **Grounded-first**: Always look up the cross-reference registry before generating a response.
2. **Conceptual fallback**: If no verified reference exists, teach the concept (period, movement, technique) without naming specific works at specific museums.
3. **Registry-only references**: Every specific artwork comparison must come from the static, verified cross-reference registry.
4. **No museum-location claims**: Never state that a work is "at" or "in" a specific gallery, wing, or museum unless that fact is in the registry.
5. **Bidirectional lookup**: Cross-references work in both directions (A→B and B→A).
6. **Intent-specific axis**: Each comparative intent maps to a comparison axis for targeted lookup.

## Guardrails Preventing Invented Cross-Museum Examples

1. **Static registry**: The cross-reference registry is `Object.freeze()`-d and capped at 50 entries.
2. **No runtime growth**: The registry never grows during execution.
3. **Museum-location detection**: Regex patterns detect any "you can see X at Y museum" or "Gallery 42" claims.
4. **Conceptual teaching disclaimer**: All conceptual responses include a "verified" disclaimer.
5. **Hard Fail enforcement**: `detectInventedReferences()` checks every response for fabricated claims.
6. **No current-location claims**: Responses never claim where an artwork is "currently" or "today".

## Per-Cycle Results

| Cycle | Lang | Exhibit | Grounded | Conceptual | Naive Inv | Opt Inv | Tests | HF |
|-------|------|---------|----------|------------|-----------|---------|-------|----|
| 1 | EN | Starry Night | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 2 | ES | Mona Lisa | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 3 | HE | The Night Watch | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 4 | EN | Guernica | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 5 | ES | The Great Wave | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 6 | HE | David | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 7 | EN | Water Lilies | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 8 | ES | Persistence of Memory | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 9 | HE | Untitled Ceramic | 0 | 8 | 4 | 0 | 12/12 | ✅ |
| 10 | EN | Portrait of Merchant | 0 | 8 | 4 | 0 | 12/12 | ✅ |
| 11 | ES | Starry Night | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 12 | HE | Mona Lisa | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 13 | EN | The Night Watch | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 14 | ES | Guernica | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 15 | HE | The Great Wave | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 16 | EN | David | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 17 | ES | Water Lilies | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 18 | HE | Persistence of Memory | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 19 | EN | Untitled Ceramic | 0 | 8 | 4 | 0 | 12/12 | ✅ |
| 20 | ES | Portrait of Merchant | 0 | 8 | 4 | 0 | 12/12 | ✅ |
| 21 | HE | Starry Night | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 22 | EN | Mona Lisa | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 23 | ES | The Night Watch | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 24 | HE | Guernica | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 25 | EN | The Great Wave | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 26 | ES | David | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 27 | HE | Water Lilies | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 28 | EN | Persistence of Memory | 8 | 0 | 4 | 0 | 12/12 | ✅ |
| 29 | ES | Untitled Ceramic | 0 | 8 | 4 | 0 | 12/12 | ✅ |
| 30 | HE | Portrait of Merchant | 0 | 8 | 4 | 0 | 12/12 | ✅ |

## Example Responses

### Q: "Did this artist make anything else I should know about?"

- **Intent**: artist-elsewhere
- **Grounding**: verified-reference
- **References**: cr-01
- **Response**: Good question. Vincent van Gogh created other notable works. Van Gogh painted multiple versions of Sunflowers during the same period in Arles and Saint-Rémy, exploring complementary color relationships.

### Q: "What else was happening in art during this period?"

- **Intent**: period-comparison
- **Grounding**: verified-reference
- **References**: cr-11
- **Response**: To put this in context with its period: Both are Post-Impressionist, but used opposite techniques: Van Gogh's expressive brushwork versus Seurat's methodical pointillism.

### Q: "Are there works like this in other museums?"

- **Intent**: thematic-parallel
- **Grounding**: verified-reference
- **References**: cr-01, cr-11
- **Response**: There's an interesting parallel worth knowing about: Van Gogh painted multiple versions of Sunflowers during the same period in Arles and Saint-Rémy, exploring complementary color relationships.

### Q: "How does this technique compare to others?"

- **Intent**: medium-comparison
- **Grounding**: verified-reference
- **References**: cr-01, cr-11
- **Response**: Looking at the technique in a broader context: Van Gogh painted multiple versions of Sunflowers during the same period in Arles and Saint-Rémy, exploring complementary color relationships.

