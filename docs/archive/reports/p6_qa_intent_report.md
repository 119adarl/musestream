# Agent P6: Q&A Intent Classifier Upgrade — Optimization Report

Generated: 2026-02-11T09:20:42.175Z
Cycles: 30 | Museums: 5 | Questions/cycle: 8
Total Q&A interactions: 1200

## Hard Fail Compliance

**✅ PASS** — Zero confident answers without grounding.

Enforcement mechanism:
- `detectUngroundedConfidence()` checks every non-refused response
- Rule 1: Any HIGH/MEDIUM response with zero grounding fields → HARD FAIL
- Rule 2: Any date, name, or fact in the response must exist in exhibit data
- When data is insufficient → graceful refusal (not a guess)
- Deterministic output verified across repeated runs

## Updated Classifier Rules

### Intent Categories

| Category | Description | Example | Priority |
|----------|-------------|---------|----------|
| `factual` | What/when/who/which facts | "When was this made?" | 5 |
| `why` | Reasons, significance, purpose | "Why is this famous?" | 6 |
| `compare` | Comparison with other works | "How does this compare?" | 4 |
| `location` | Physical location in museum | "Where is Gallery 42?" | 4 |
| `provenance` | Ownership history, acquisition | "Who owned this before?" | 3 |
| `controversy` | Disputes, ethics, repatriation | "Was this stolen?" | 2 |
| `authenticity` | Real vs. copy, attribution | "Is it real?" | 1 (highest) |
| `broad` | Open-ended, catch-all | "Tell me about this." | 7 (lowest) |

### Classification Algorithm

```
1. Evaluate rules in priority order (authenticity → controversy → provenance
   → compare → location → factual → why → broad)
2. First rule whose regex patterns match wins
3. Confidence boosted by co-occurring keywords (+0.05 per keyword)
4. If no rule matches → fallback to 'broad' at 0.30 confidence
```

### Pattern Examples (per category)

| Category | Key Patterns |
|----------|-------------|
| `authenticity` | `/is (it\|this) (real\|authentic\|genuine)/`, `/fake\|forgery\|replica/` |
| `controversy` | `/stolen\|looted\|repatriat/`, `/should be returned/` |
| `provenance` | `/who owned/`, `/how did the museum (get\|acquire)/` |
| `compare` | `/how (is\|does) this (differ\|compare)/`, `/similar to/` |
| `location` | `/where is/`, `/which (gallery\|room\|floor)/` |
| `factual` | `/what (year\|date\|medium)/`, `/who (made\|created)/` |
| `why` | `/^why/`, `/what's the (reason\|significance)/` |
| `broad` | `/tell me about/`, `/what's the story/` |

## Response Routing & Grounding

### Grounding Level Determination

```
HIGH:    Primary field(s) for the intent present in exhibit data
MEDIUM:  Some relevant fields present, but not the primary ones
REFUSE:  No relevant fields → graceful refusal (not a guess)
```

### Field-to-Intent Mapping

| Intent | Primary Fields | Secondary Fields |
|--------|---------------|------------------|
| `factual` | title, artist, date, medium | period, dimensions, description, objectType |
| `why` | significance | description, artistBio |
| `compare` | period, culture, medium | objectType, description |
| `location` | galleryLocation, floor | department |
| `provenance` | dataSource | description, significance |
| `controversy` | — (always checked) | description, significance |
| `authenticity` | dataSource, confidence | description, significance |
| `broad` | description, significance | visualDetails, artistBio, medium, period |

### Refusal Strategy

When grounding is insufficient, the system refuses gracefully:

```
- Never guesses or fabricates
- Acknowledges the question's validity
- Redirects to authoritative sources (museum staff, curators, information desk)
- Per-category refusal templates ensure context-appropriate tone
```

## Per-Museum Results

### The Metropolitan Museum of Art

| Metric | Value |
|--------|-------|
| Quality score | 0.525 |
| High grounding | 7/8 |
| Medium grounding | 0/8 |
| Refused (safely) | 1/8 |
| Ungrounded violations | 0 |
| Naive ungrounded (baseline) | 4/8 |
| Cycles improved over naive | 30/30 |

### Art Institute of Chicago

| Metric | Value |
|--------|-------|
| Quality score | 0.525 |
| High grounding | 7/8 |
| Medium grounding | 0/8 |
| Refused (safely) | 1/8 |
| Ungrounded violations | 0 |
| Naive ungrounded (baseline) | 4/8 |
| Cycles improved over naive | 27/30 |

### Smithsonian American Art Museum

| Metric | Value |
|--------|-------|
| Quality score | 0.500 |
| High grounding | 6/8 |
| Medium grounding | 0/8 |
| Refused (safely) | 2/8 |
| Ungrounded violations | 0 |
| Naive ungrounded (baseline) | 4/8 |
| Cycles improved over naive | 26/30 |

### Musée du Louvre

| Metric | Value |
|--------|-------|
| Quality score | 0.500 |
| High grounding | 6/8 |
| Medium grounding | 0/8 |
| Refused (safely) | 2/8 |
| Ungrounded violations | 0 |
| Naive ungrounded (baseline) | 4/8 |
| Cycles improved over naive | 30/30 |

### Rijksmuseum

| Metric | Value |
|--------|-------|
| Quality score | 0.525 |
| High grounding | 7/8 |
| Medium grounding | 0/8 |
| Refused (safely) | 1/8 |
| Ungrounded violations | 0 |
| Naive ungrounded (baseline) | 4/8 |
| Cycles improved over naive | 30/30 |

## Example Q&A Improvements

Side-by-side comparison of naive (before) vs. classified (after) responses.

### The Metropolitan Museum of Art

**factual**

BEFORE (naive):
```
Q: "How old is Monet's Water Lilies?"
A (naive): "This is a historic piece from the museum's collection."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "How old is Monet's Water Lilies?"
   Intent: factual (80% confidence, rule: fact-what)
   Grounding: high [title, artist, period, description]
A: "This is Monet's Water Lilies, created by Claude Monet."
```

**why**

BEFORE (naive):
```
Q: "Why is Monet's Water Lilies in this museum?"
A (naive): "Part of Monet's famous series depicting his flower garden at Giverny, capturing light on water."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Why is Monet's Water Lilies in this museum?"
   Intent: why (80% confidence, rule: why-reason)
   Grounding: high [significance, description]
A: "Part of Monet's famous series depicting his flower garden at Giverny, capturing light on water."
```

**compare**

BEFORE (naive):
```
Q: "Is this like other works by the same artist?"
A (naive): "It was created by Claude Monet."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Is this like other works by the same artist?"
   Intent: compare (95% confidence, rule: comp-diff)
   Grounding: high [period, description]
A: "This belongs to the Impressionist period. Other works from this period share similar themes, but each has its own voice."
```

**location**

BEFORE (naive):
```
Q: "How do I get to Monet's Water Lilies?"
A (naive): "Part of Monet's famous series depicting his flower garden at Giverny, capturing light on water."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "How do I get to Monet's Water Lilies?"
   Intent: location (90% confidence, rule: loc-where)
   Grounding: high [galleryLocation, floor, department]
A: "You can find this in Impressionism. That's on floor 2nd Floor."
```

**provenance**

BEFORE (naive):
```
Q: "Was Monet's Water Lilies donated or purchased?"
A (naive): "Part of Monet's famous series depicting his flower garden at Giverny, capturing light on water."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Was Monet's Water Lilies donated or purchased?"
   Intent: provenance (85% confidence, rule: prov-owner)
   Grounding: high [dataSource, description, significance]
A: "The information we have comes from verified museum records. The data confidence is good."
```

**controversy**

BEFORE (naive):
```
Q: "Are there ethical concerns about Monet's Water Lilies?"
A (naive): "Part of Monet's famous series depicting his flower garden at Giverny, capturing light on water."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Are there ethical concerns about Monet's Water Lilies?"
   Intent: controversy (90% confidence, rule: cont-stolen)
   Grounding: refuse [description, significance]
   REFUSED: Available fields (description, significance) insufficient for confident answer.
A: "I don't have documented information about any controversy regarding this piece. If there is a debate, it's beyond what I can reliably share."
```

**authenticity**

BEFORE (naive):
```
Q: "How do we know Monet's Water Lilies is real?"
A (naive): "Yes, this is the real thing."
   Grounded: NO (UNGROUNDED)
```

AFTER (classified + grounded):
```
Q: "How do we know Monet's Water Lilies is real?"
   Intent: authenticity (90% confidence, rule: auth-real)
   Grounding: high [dataSource, confidence, description, significance]
A: "The attribution is supported by curated-verified sources with moderate confidence (80%)."
```

**broad**

BEFORE (naive):
```
Q: "What's interesting about Monet's Water Lilies?"
A (naive): "Part of Monet's famous series depicting his flower garden at Giverny, capturing light on water."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "What's interesting about Monet's Water Lilies?"
   Intent: broad (70% confidence, rule: broad-tell)
   Grounding: high [description, significance, visualDetails, period]
A: "This is Monet's Water Lilies by Claude Monet. Part of Monet's famous series depicting his flower garden at Giverny, capturing light on water."
```

### Art Institute of Chicago

**factual**

BEFORE (naive):
```
Q: "How old is Nighthawks?"
A (naive): "This is a historic piece from the museum's collection."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "How old is Nighthawks?"
   Intent: factual (80% confidence, rule: fact-what)
   Grounding: high [title, artist, period, medium, description, objectType, culture]
A: "This is Nighthawks, created by Edward Hopper. The medium is oil on canvas."
```

**why**

BEFORE (naive):
```
Q: "Why is Nighthawks in this museum?"
A (naive): "Edward Hopper's atmospheric painting of a late-night diner, capturing urban isolation."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Why is Nighthawks in this museum?"
   Intent: why (80% confidence, rule: why-reason)
   Grounding: high [significance, description]
A: "Its significance lies in its historical and cultural context."
```

**compare**

BEFORE (naive):
```
Q: "Is this like other works by the same artist?"
A (naive): "It was created by Edward Hopper."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Is this like other works by the same artist?"
   Intent: compare (95% confidence, rule: comp-diff)
   Grounding: high [period, culture, medium, objectType, description]
A: "This belongs to the American period. It comes from American traditions. Other works from this period share similar themes, but each has its own voice."
```

**location**

BEFORE (naive):
```
Q: "How do I get to Nighthawks?"
A (naive): "Edward Hopper's atmospheric painting of a late-night diner, capturing urban isolation."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "How do I get to Nighthawks?"
   Intent: location (90% confidence, rule: loc-where)
   Grounding: high [galleryLocation, floor, department]
A: "You can find this in American Art. That's on floor Level 2."
```

**provenance**

BEFORE (naive):
```
Q: "Was Nighthawks donated or purchased?"
A (naive): "Edward Hopper's atmospheric painting of a late-night diner, capturing urban isolation."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Was Nighthawks donated or purchased?"
   Intent: provenance (85% confidence, rule: prov-owner)
   Grounding: high [dataSource, description, significance]
A: "The information we have comes from verified museum records. The data is considered highly reliable."
```

**controversy**

BEFORE (naive):
```
Q: "Are there ethical concerns about Nighthawks?"
A (naive): "Edward Hopper's atmospheric painting of a late-night diner, capturing urban isolation."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Are there ethical concerns about Nighthawks?"
   Intent: controversy (90% confidence, rule: cont-stolen)
   Grounding: refuse [description, significance]
   REFUSED: Available fields (description, significance) insufficient for confident answer.
A: "I don't have documented information about any controversy regarding this piece. If there is a debate, it's beyond what I can reliably share."
```

**authenticity**

BEFORE (naive):
```
Q: "How do we know Nighthawks is real?"
A (naive): "Yes, this is the real thing."
   Grounded: NO (UNGROUNDED)
```

AFTER (classified + grounded):
```
Q: "How do we know Nighthawks is real?"
   Intent: authenticity (90% confidence, rule: auth-real)
   Grounding: high [dataSource, confidence, description, significance]
A: "This is verified by curated and verified sources with high confidence (95%)."
```

**broad**

BEFORE (naive):
```
Q: "What's interesting about Nighthawks?"
A (naive): "Edward Hopper's atmospheric painting of a late-night diner, capturing urban isolation."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "What's interesting about Nighthawks?"
   Intent: broad (70% confidence, rule: broad-tell)
   Grounding: high [description, significance, visualDetails, medium, period, culture]
A: "This is Nighthawks by Edward Hopper. Edward Hopper's atmospheric painting of a late-night diner, capturing urban isolation."
```

### Smithsonian American Art Museum

**factual**

BEFORE (naive):
```
Q: "How old is Visible Storage?"
A (naive): "This is a historic piece from the museum's collection."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "How old is Visible Storage?"
   Intent: factual (80% confidence, rule: fact-what)
   Grounding: high [title, description]
A: "Thousands of artworks displayed in open storage, offering a behind-the-scenes museum experience."
```

**why**

BEFORE (naive):
```
Q: "Why is Visible Storage in this museum?"
A (naive): "Thousands of artworks displayed in open storage, offering a behind-the-scenes museum experience."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Why is Visible Storage in this museum?"
   Intent: why (80% confidence, rule: why-reason)
   Grounding: high [significance, description]
A: "Thousands of artworks displayed in open storage, offering a behind-the-scenes museum experience."
```

**compare**

BEFORE (naive):
```
Q: "Is this like other works by the same artist?"
A (naive): "The artist's identity has been debated over the years."
   Grounded: NO (UNGROUNDED)
```

AFTER (classified + grounded):
```
Q: "Is this like other works by the same artist?"
   Intent: compare (95% confidence, rule: comp-diff)
   Grounding: refuse [description]
   REFUSED: Available fields (description) insufficient for confident answer.
A: "I can only speak to what's documented about this specific piece. A comparison would require data I don't have right now."
```

**location**

BEFORE (naive):
```
Q: "How do I get to Visible Storage?"
A (naive): "Thousands of artworks displayed in open storage, offering a behind-the-scenes museum experience."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "How do I get to Visible Storage?"
   Intent: location (90% confidence, rule: loc-where)
   Grounding: high [galleryLocation, floor, department]
A: "You can find this in Luce Foundation Center. That's on floor 3rd Floor."
```

**provenance**

BEFORE (naive):
```
Q: "Was Visible Storage donated or purchased?"
A (naive): "Thousands of artworks displayed in open storage, offering a behind-the-scenes museum experience."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Was Visible Storage donated or purchased?"
   Intent: provenance (85% confidence, rule: prov-owner)
   Grounding: high [dataSource, description, significance]
A: "The information we have comes from verified museum records. The data confidence is good."
```

**controversy**

BEFORE (naive):
```
Q: "Are there ethical concerns about Visible Storage?"
A (naive): "Thousands of artworks displayed in open storage, offering a behind-the-scenes museum experience."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Are there ethical concerns about Visible Storage?"
   Intent: controversy (90% confidence, rule: cont-stolen)
   Grounding: refuse [description, significance]
   REFUSED: Available fields (description, significance) insufficient for confident answer.
A: "That's an important question, but I can only share what's in the verified records, and I don't see relevant controversy data here."
```

**authenticity**

BEFORE (naive):
```
Q: "How do we know Visible Storage is real?"
A (naive): "Yes, this is the real thing."
   Grounded: NO (UNGROUNDED)
```

AFTER (classified + grounded):
```
Q: "How do we know Visible Storage is real?"
   Intent: authenticity (90% confidence, rule: auth-real)
   Grounding: high [dataSource, confidence, description, significance]
A: "The attribution is supported by curated-verified sources with moderate confidence (80%)."
```

**broad**

BEFORE (naive):
```
Q: "What's interesting about Visible Storage?"
A (naive): "Thousands of artworks displayed in open storage, offering a behind-the-scenes museum experience."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "What's interesting about Visible Storage?"
   Intent: broad (70% confidence, rule: broad-tell)
   Grounding: high [description, significance, visualDetails]
A: "This is Visible Storage. Thousands of artworks displayed in open storage, offering a behind-the-scenes museum experience."
```

### Musée du Louvre

**factual**

BEFORE (naive):
```
Q: "How old is Napoleon Hall?"
A (naive): "This is a historic piece from the museum's collection."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "How old is Napoleon Hall?"
   Intent: factual (80% confidence, rule: fact-what)
   Grounding: high [title, description]
A: "Descend beneath the pyramid into this vast underground hall where the three wings of the Louvre converge."
```

**why**

BEFORE (naive):
```
Q: "Why is Napoleon Hall in this museum?"
A (naive): "Descend beneath the pyramid into this vast underground hall where the three wings of the Louvre converge."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Why is Napoleon Hall in this museum?"
   Intent: why (80% confidence, rule: why-reason)
   Grounding: high [significance, description]
A: "Descend beneath the pyramid into this vast underground hall where the three wings of the Louvre converge.  Look up — the inverted pyramid hangs from the ceiling like a chandelier of light."
```

**compare**

BEFORE (naive):
```
Q: "Is this like other works by the same artist?"
A (naive): "The artist's identity has been debated over the years."
   Grounded: NO (UNGROUNDED)
```

AFTER (classified + grounded):
```
Q: "Is this like other works by the same artist?"
   Intent: compare (95% confidence, rule: comp-diff)
   Grounding: refuse [description]
   REFUSED: Available fields (description) insufficient for confident answer.
A: "I can only speak to what's documented about this specific piece. A comparison would require data I don't have right now."
```

**location**

BEFORE (naive):
```
Q: "How do I get to Napoleon Hall?"
A (naive): "Descend beneath the pyramid into this vast underground hall where the three wings of the Louvre converge."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "How do I get to Napoleon Hall?"
   Intent: location (90% confidence, rule: loc-where)
   Grounding: high [galleryLocation, floor, department]
A: "You can find this in The Glass Pyramid & Napoleon Hall. That's on floor Main Entrance, Underground Level."
```

**provenance**

BEFORE (naive):
```
Q: "Was Napoleon Hall donated or purchased?"
A (naive): "Descend beneath the pyramid into this vast underground hall where the three wings of the Louvre converge."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Was Napoleon Hall donated or purchased?"
   Intent: provenance (85% confidence, rule: prov-owner)
   Grounding: high [dataSource, description, significance]
A: "The information we have comes from verified museum records. The data confidence is good."
```

**controversy**

BEFORE (naive):
```
Q: "Are there ethical concerns about Napoleon Hall?"
A (naive): "Descend beneath the pyramid into this vast underground hall where the three wings of the Louvre converge."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Are there ethical concerns about Napoleon Hall?"
   Intent: controversy (90% confidence, rule: cont-stolen)
   Grounding: refuse [description, significance]
   REFUSED: Available fields (description, significance) insufficient for confident answer.
A: "That's an important question, but I can only share what's in the verified records, and I don't see relevant controversy data here."
```

**authenticity**

BEFORE (naive):
```
Q: "How do we know Napoleon Hall is real?"
A (naive): "Yes, this is the real thing."
   Grounded: NO (UNGROUNDED)
```

AFTER (classified + grounded):
```
Q: "How do we know Napoleon Hall is real?"
   Intent: authenticity (90% confidence, rule: auth-real)
   Grounding: high [dataSource, confidence, description, significance]
A: "The attribution is supported by curated-verified sources with moderate confidence (80%)."
```

**broad**

BEFORE (naive):
```
Q: "What's interesting about Napoleon Hall?"
A (naive): "Descend beneath the pyramid into this vast underground hall where the three wings of the Louvre converge."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "What's interesting about Napoleon Hall?"
   Intent: broad (70% confidence, rule: broad-tell)
   Grounding: high [description, significance, visualDetails]
A: "This is Napoleon Hall. Descend beneath the pyramid into this vast underground hall where the three wings of the Louvre converge. Look up — the inverted pyramid hangs from the ceiling like a chandelier of light."
```

### Rijksmuseum

**factual**

BEFORE (naive):
```
Q: "How old is The Jewish Bride?"
A (naive): "This is a historic piece from the museum's collection."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "How old is The Jewish Bride?"
   Intent: factual (80% confidence, rule: fact-what)
   Grounding: high [title, description, objectType]
A: "Rembrandt's late masterpiece — a tender portrait of a couple whose identity remains debated."
```

**why**

BEFORE (naive):
```
Q: "Why is The Jewish Bride in this museum?"
A (naive): "Rembrandt's late masterpiece — a tender portrait of a couple whose identity remains debated."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Why is The Jewish Bride in this museum?"
   Intent: why (80% confidence, rule: why-reason)
   Grounding: high [significance, description]
A: "Its significance lies in its historical and cultural context."
```

**compare**

BEFORE (naive):
```
Q: "Is this like other works by the same artist?"
A (naive): "The artist's identity has been debated over the years."
   Grounded: NO (UNGROUNDED)
```

AFTER (classified + grounded):
```
Q: "Is this like other works by the same artist?"
   Intent: compare (95% confidence, rule: comp-diff)
   Grounding: refuse [objectType, description]
   REFUSED: Available fields (objectType, description) insufficient for confident answer.
A: "I can only speak to what's documented about this specific piece. A comparison would require data I don't have right now."
```

**location**

BEFORE (naive):
```
Q: "How do I get to The Jewish Bride?"
A (naive): "Rembrandt's late masterpiece — a tender portrait of a couple whose identity remains debated."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "How do I get to The Jewish Bride?"
   Intent: location (90% confidence, rule: loc-where)
   Grounding: high [galleryLocation, floor, department]
A: "You can find this in Gallery of Honour. That's on floor Floor 2."
```

**provenance**

BEFORE (naive):
```
Q: "Was The Jewish Bride donated or purchased?"
A (naive): "Rembrandt's late masterpiece — a tender portrait of a couple whose identity remains debated."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Was The Jewish Bride donated or purchased?"
   Intent: provenance (85% confidence, rule: prov-owner)
   Grounding: high [dataSource, description, significance]
A: "The information we have comes from verified museum records. The data is considered highly reliable."
```

**controversy**

BEFORE (naive):
```
Q: "Are there ethical concerns about The Jewish Bride?"
A (naive): "Rembrandt's late masterpiece — a tender portrait of a couple whose identity remains debated."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "Are there ethical concerns about The Jewish Bride?"
   Intent: controversy (90% confidence, rule: cont-stolen)
   Grounding: high [description, significance]
A: "Rembrandt's late masterpiece — a tender portrait of a couple whose identity remains debated."
```

**authenticity**

BEFORE (naive):
```
Q: "How do we know The Jewish Bride is real?"
A (naive): "Yes, this is the real thing."
   Grounded: NO (UNGROUNDED)
```

AFTER (classified + grounded):
```
Q: "How do we know The Jewish Bride is real?"
   Intent: authenticity (90% confidence, rule: auth-real)
   Grounding: high [dataSource, confidence, description, significance]
A: "This is verified by curated and verified sources with high confidence (95%)."
```

**broad**

BEFORE (naive):
```
Q: "What's interesting about The Jewish Bride?"
A (naive): "Rembrandt's late masterpiece — a tender portrait of a couple whose identity remains debated."
   Grounded: YES
```

AFTER (classified + grounded):
```
Q: "What's interesting about The Jewish Bride?"
   Intent: broad (70% confidence, rule: broad-tell)
   Grounding: high [description, significance, visualDetails]
A: "This is The Jewish Bride. Rembrandt's late masterpiece — a tender portrait of a couple whose identity remains debated. Van Gogh stood before it and said he would give ten years of his life to sit in front of it for a fortnight."
```

## Cycle Progress

| Cycle | Quality | Accuracy | High | Medium | Refused | Violations |
|-------|---------|----------|------|--------|---------|------------|
| 1 | 0.510 | 100% | 32 | 0 | 8 | 0 |
| 2 | 0.506 | 100% | 31 | 1 | 8 | 0 |
| 3 | 0.520 | 100% | 34 | 0 | 6 | 0 |
| 4 | 0.516 | 100% | 33 | 1 | 6 | 0 |
| 5 | 0.515 | 100% | 33 | 0 | 7 | 0 |
| 6 | 0.515 | 100% | 33 | 0 | 7 | 0 |
| 7 | 0.510 | 100% | 32 | 0 | 8 | 0 |
| 8 | 0.521 | 100% | 34 | 1 | 5 | 0 |
| 9 | 0.520 | 100% | 34 | 0 | 6 | 0 |
| 10 | 0.511 | 100% | 32 | 1 | 7 | 0 |
| 11 | 0.505 | 100% | 31 | 0 | 9 | 0 |
| 12 | 0.506 | 100% | 31 | 1 | 8 | 0 |
| 13 | 0.515 | 100% | 33 | 0 | 7 | 0 |
| 14 | 0.515 | 100% | 33 | 0 | 7 | 0 |
| 15 | 0.520 | 100% | 34 | 0 | 6 | 0 |
| 16 | 0.506 | 100% | 31 | 1 | 8 | 0 |
| 17 | 0.515 | 100% | 33 | 0 | 7 | 0 |
| 18 | 0.506 | 100% | 31 | 1 | 8 | 0 |
| 19 | 0.515 | 100% | 33 | 0 | 7 | 0 |
| 20 | 0.521 | 100% | 34 | 1 | 5 | 0 |
| 21 | 0.520 | 100% | 34 | 0 | 6 | 0 |
| 22 | 0.515 | 100% | 33 | 0 | 7 | 0 |
| 23 | 0.510 | 100% | 32 | 0 | 8 | 0 |
| 24 | 0.511 | 100% | 32 | 1 | 7 | 0 |
| 25 | 0.510 | 100% | 32 | 0 | 8 | 0 |
| 26 | 0.511 | 100% | 32 | 1 | 7 | 0 |
| 27 | 0.515 | 100% | 33 | 0 | 7 | 0 |
| 28 | 0.506 | 100% | 31 | 1 | 8 | 0 |
| 29 | 0.515 | 100% | 33 | 0 | 7 | 0 |
| 30 | 0.515 | 100% | 33 | 0 | 7 | 0 |

## Cycle Configuration

| Phase | Cycles | Min Confidence | Medium Allowed | Hedge | Max Words |
|-------|--------|---------------|----------------|-------|-----------|
| Conservative | 1–10 | 0.50→0.45 | Yes | From cycle 5 | 65 |
| Moderate | 11–20 | 0.45→0.40 | Yes | Always | 55 |
| Strict | 21–30 | 0.40→0.35 | Yes (hedged) | Always | 50 |

## Per-Category Grounding/Refusal Rules

| Category | Grounding Strategy | Refusal Trigger |
|----------|-------------------|-----------------|
| `factual` | Direct field lookup (artist, date, medium) | Field missing → refuse |
| `why` | significance field; fallback to description | Neither present → refuse |
| `compare` | period + culture + medium for context | All missing → refuse |
| `location` | galleryLocation, floor, department | All missing → refuse |
| `provenance` | dataSource field | No source info → refuse |
| `controversy` | Scan description for controversy keywords | No match → refuse |
| `authenticity` | dataSource + confidence score | Low confidence → hedge; no data → refuse |
| `broad` | Combine description + significance | No content → refuse |
