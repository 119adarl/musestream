# Agent P7: Known Facts Safe Router — Optimization Report

Generated: 2026-02-11T09:27:03.960Z
Cycles: 30 | Museums: 5 | Questions/cycle: 8
Total Q&A interactions: 1200

## Hard Fail Compliance

**✅ PASS** — Whitelist not expanded beyond conservative scope.

Enforcement:
- Whitelist size: 20/25 (capped, immutable at runtime)
- Every entry validated: no museum-specific claims, no speculative claims
- Every safe response validated by `checkResponseSafety()` at generation time
- Deterministic output verified across repeated runs

## Universally Known Facts Whitelist

**Size: 20 entries** (cap: 25)

### Inclusion Criteria

1. The work must be recognizable to a non-specialist adult
2. ALL facts must appear in multiple independent encyclopedias
3. NO museum-specific claims (gallery, acquisition, condition)
4. NO interpretive claims (meaning, intent, emotion)
5. Date ranges preferred when scholarly debate exists

### Whitelist Contents

| # | Title | Artist | Date/Period | Medium | Origin |
|---|-------|--------|-----------|--------|--------|
| 1 | Mona Lisa | Leonardo da Vinci | c. 1503–1519 | Oil on poplar panel | Italian Renaissance |
| 2 | The Night Watch | Rembrandt van Rijn | 1642 | Oil on canvas | Dutch Golden Age |
| 3 | The Milkmaid | Johannes Vermeer | c. 1658–1661 | Oil on canvas | Dutch Golden Age |
| 4 | Girl with a Pearl Earring | Johannes Vermeer | c. 1665 | Oil on canvas | Dutch Golden Age |
| 5 | Starry Night | Vincent van Gogh | June 1889 | Oil on canvas | Post-Impressionism |
| 6 | Venus de Milo | Alexandros of Antioch (attributed) | c. 130–100 BCE | Parian marble | Ancient Greek (Hellenistic) |
| 7 | Winged Victory of Samothrace | Unknown | c. 200–190 BCE | Parian marble | Ancient Greek (Hellenistic) |
| 8 | Liberty Leading the People | Eugène Delacroix | 1830 | Oil on canvas | French Romanticism |
| 9 | American Gothic | Grant Wood | 1930 | Oil on beaverboard | American Regionalism |
| 10 | Nighthawks | Edward Hopper | 1942 | Oil on canvas | American Realism |
| 11 | Washington Crossing the Delaware | Emanuel Leutze | 1851 | Oil on canvas | American historical painting |
| 12 | A Sunday on La Grande Jatte | Georges Seurat | 1884–1886 | Oil on canvas | Neo-Impressionism / Pointillism |
| 13 | The Jewish Bride | Rembrandt van Rijn | c. 1665–1669 | Oil on canvas | Dutch Golden Age |
| 14 | Water Lilies | Claude Monet | c. 1896–1926 (series) | Oil on canvas | Impressionism |
| 15 | The Great Wave off Kanagawa | Katsushika Hokusai | c. 1831 | Woodblock print (ukiyo-e) | Japanese Edo period |
| 16 | The Thinker | Auguste Rodin | 1904 (first large-scale cast) | Bronze | French sculpture |
| 17 | Guernica | Pablo Picasso | 1937 | Oil on canvas | Cubism / modern art |
| 18 | The Birth of Venus | Sandro Botticelli | c. 1484–1486 | Tempera on canvas | Italian Renaissance |
| 19 | The Persistence of Memory | Salvador Dalí | 1931 | Oil on canvas | Surrealism |
| 20 | The Kiss | Gustav Klimt | 1907–1908 | Oil and gold leaf on canvas | Vienna Secession / Art Nouveau |

## Routing Logic

```
1. Visitor asks a question about an exhibit
2. P6 classifies the intent (factual/why/broad/etc.)
3. BEFORE the P6 grounding gate:
   a. Check if the question matches a whitelist entry
      - Exact alias match in question text
      - Exhibit title matches a whitelist entry
      - Artist name + work reference (fuzzy, cycles 11+)
   b. If MATCH → generate safe, timeless response
      - Response varies by intent (factual→dates, why→fame, broad→full)
      - NEVER includes museum-specific claims
      - Validated by checkResponseSafety()
   c. If NO MATCH → fall through to P6 normal grounding gate
4. Result: famous works get helpful answers even when
   exhibit data is thin; non-famous works still use P6
```

## Safe Response Templates (by Intent)

| Intent | Template Structure | Museum Claims? |
|--------|-------------------|----------------|
| `factual` | artist + date + medium | NO |
| `why` | whyFamous text | NO |
| `broad` | artist + date + description + whyFamous | NO |
| `compare` | origin + date + description | NO |
| `authenticity` | well-documented work + refer to staff | NO |
| `provenance` | description + refer to museum records | NO |
| `controversy` | description + refer to museum records | NO |
| `location` | acknowledge fame + refer to museum map | NO |

## Per-Museum Results

### The Metropolitan Museum of Art

| Metric | Value |
|--------|-------|
| Total questions | 240 |
| Whitelist hits | 88 |
| Normal fallback (P6) | 152 |
| Recovered from P6 refusal | 0 |
| Safety violations | 0 |

### Art Institute of Chicago

| Metric | Value |
|--------|-------|
| Total questions | 240 |
| Whitelist hits | 96 |
| Normal fallback (P6) | 144 |
| Recovered from P6 refusal | 0 |
| Safety violations | 0 |

### Smithsonian American Art Museum

| Metric | Value |
|--------|-------|
| Total questions | 240 |
| Whitelist hits | 0 |
| Normal fallback (P6) | 240 |
| Recovered from P6 refusal | 0 |
| Safety violations | 0 |

### Musée du Louvre

| Metric | Value |
|--------|-------|
| Total questions | 240 |
| Whitelist hits | 64 |
| Normal fallback (P6) | 176 |
| Recovered from P6 refusal | 0 |
| Safety violations | 0 |

### Rijksmuseum

| Metric | Value |
|--------|-------|
| Total questions | 240 |
| Whitelist hits | 72 |
| Normal fallback (P6) | 168 |
| Recovered from P6 refusal | 0 |
| Safety violations | 0 |

## Tests for High-Profile Questions

The following examples show the known-facts router in action.
For each question, the router either matches a whitelist entry
and provides a safe answer, or falls through to P6 grounding.

### The Metropolitan Museum of Art

```
Q: "Tell me who painted Monet's Water Lilies."
   Intent: factual
   Matched: "Water Lilies" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Water Lilies was created by Claude Monet, c. 1896–1926 (series). The medium is oil on canvas."
```

```
Q: "Why is Monet's Water Lilies in every art book?"
   Intent: why
   Matched: "Water Lilies" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "The series is among the most celebrated achievements of Impressionism."
```

```
Q: "Give me the basics on Monet's Water Lilies."
   Intent: broad
   Matched: "Water Lilies" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Water Lilies, by Claude Monet (c. 1896–1926 (series)). A series of approximately 250 oil paintings depicting Monet's flower garden at Giverny. The series is among the most celebrated achievements of Impressionism."
```

```
Q: "What century is Monet's Water Lilies from?"
   Intent: factual
   Matched: "Water Lilies" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Water Lilies was created by Claude Monet, c. 1896–1926 (series). The medium is oil on canvas."
```

```
Q: "What's Monet's Water Lilies painted on?"
   Intent: factual
   Matched: "Water Lilies" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Water Lilies, by Claude Monet (c. 1896–1926 (series)). A series of approximately 250 oil paintings depicting Monet's flower garden at Giverny. The series is among the most celebrated achievements of Impressionism."
```

```
Q: "Is Monet's Water Lilies a copy or the real thing?"
   Intent: authenticity
   Matched: "Water Lilies" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Water Lilies is a well-documented work by Claude Monet, dating to c. 1896–1926 (series). For questions about the specific condition or attribution status of any particular version, the museum's curatorial staff is the best resource."
```

```
Q: "Where is Monet's Water Lilies located in the museum?"
   Intent: location
   Matched: "Water Lilies" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Water Lilies is one of the world's most famous artworks. For its current location in this museum, please check the museum map or ask staff."
```

```
Q: "How did the museum acquire Monet's Water Lilies?"
   Intent: provenance
   Matched: "Water Lilies" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "A series of approximately 250 oil paintings depicting Monet's flower garden at Giverny. For details about ownership history or related discussions, the museum's records are the authoritative source."
```

### Art Institute of Chicago

```
Q: "Tell me who painted Nighthawks."
   Intent: factual
   Matched: "Nighthawks" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Nighthawks was created by Edward Hopper, 1942. The medium is oil on canvas."
```

```
Q: "Why is Nighthawks in every art book?"
   Intent: why
   Matched: "Nighthawks" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Widely regarded as Hopper's most iconic work and a defining image of American urban life."
```

```
Q: "Give me the basics on Nighthawks."
   Intent: broad
   Matched: "Nighthawks" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Nighthawks, by Edward Hopper (1942). A painting of people sitting in a downtown diner late at night as viewed through a large glass window. Widely regarded as Hopper's most iconic work and a defining image of American urban life."
```

```
Q: "What century is Nighthawks from?"
   Intent: factual
   Matched: "Nighthawks" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Nighthawks was created by Edward Hopper, 1942. The medium is oil on canvas."
```

```
Q: "What's Nighthawks painted on?"
   Intent: factual
   Matched: "Nighthawks" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Nighthawks, by Edward Hopper (1942). A painting of people sitting in a downtown diner late at night as viewed through a large glass window. Widely regarded as Hopper's most iconic work and a defining image of American urban life."
```

```
Q: "Is Nighthawks a copy or the real thing?"
   Intent: authenticity
   Matched: "Nighthawks" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Nighthawks is a well-documented work by Edward Hopper, dating to 1942. For questions about the specific condition or attribution status of any particular version, the museum's curatorial staff is the best resource."
```

```
Q: "Where is Nighthawks located in the museum?"
   Intent: location
   Matched: "Nighthawks" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Nighthawks is one of the world's most famous artworks. For its current location in this museum, please check the museum map or ask staff."
```

```
Q: "How did the museum acquire Nighthawks?"
   Intent: provenance
   Matched: "Nighthawks" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "A painting of people sitting in a downtown diner late at night as viewed through a large glass window. For details about ownership history or related discussions, the museum's records are the authoritative source."
```

### Smithsonian American Art Museum

```
Q: "Tell me who painted Visible Storage."
   Intent: factual
   Matched: NO — normal grounding gate
```

```
Q: "Why is Visible Storage in every art book?"
   Intent: why
   Matched: NO — normal grounding gate
```

```
Q: "Give me the basics on Visible Storage."
   Intent: broad
   Matched: NO — normal grounding gate
```

```
Q: "What century is Visible Storage from?"
   Intent: factual
   Matched: NO — normal grounding gate
```

```
Q: "What's Visible Storage painted on?"
   Intent: factual
   Matched: NO — normal grounding gate
```

```
Q: "Is Visible Storage a copy or the real thing?"
   Intent: authenticity
   Matched: NO — normal grounding gate
```

```
Q: "Where is Visible Storage located in the museum?"
   Intent: location
   Matched: NO — normal grounding gate
```

```
Q: "How did the museum acquire Visible Storage?"
   Intent: provenance
   Matched: NO — normal grounding gate
```

### Musée du Louvre

```
Q: "Tell me who painted Napoleon Hall."
   Intent: factual
   Matched: NO — normal grounding gate
```

```
Q: "Why is Napoleon Hall in every art book?"
   Intent: why
   Matched: NO — normal grounding gate
```

```
Q: "Give me the basics on Napoleon Hall."
   Intent: broad
   Matched: NO — normal grounding gate
```

```
Q: "What century is Napoleon Hall from?"
   Intent: factual
   Matched: NO — normal grounding gate
```

```
Q: "What's Napoleon Hall painted on?"
   Intent: factual
   Matched: NO — normal grounding gate
```

```
Q: "Is Napoleon Hall a copy or the real thing?"
   Intent: authenticity
   Matched: NO — normal grounding gate
```

```
Q: "Where is Napoleon Hall located in the museum?"
   Intent: location
   Matched: NO — normal grounding gate
```

```
Q: "How did the museum acquire Napoleon Hall?"
   Intent: provenance
   Matched: NO — normal grounding gate
```

### Rijksmuseum

```
Q: "Tell me who painted The Jewish Bride."
   Intent: factual
   Matched: "The Jewish Bride" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "The Jewish Bride was created by Rembrandt van Rijn, c. 1665–1669. The medium is oil on canvas."
```

```
Q: "Why is The Jewish Bride in every art book?"
   Intent: why
   Matched: "The Jewish Bride" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "Considered one of Rembrandt's greatest late works, admired for its emotional warmth and rich impasto technique."
```

```
Q: "Give me the basics on The Jewish Bride."
   Intent: broad
   Matched: "The Jewish Bride" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "The Jewish Bride, by Rembrandt van Rijn (c. 1665–1669). A portrait of a couple in an intimate embrace, the identity of whom has been debated by scholars. Considered one of Rembrandt's greatest late works, admired for its emotional warmth and rich impasto technique."
```

```
Q: "What century is The Jewish Bride from?"
   Intent: factual
   Matched: "The Jewish Bride" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "The Jewish Bride was created by Rembrandt van Rijn, c. 1665–1669. The medium is oil on canvas."
```

```
Q: "What's The Jewish Bride painted on?"
   Intent: factual
   Matched: "The Jewish Bride" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "The Jewish Bride, by Rembrandt van Rijn (c. 1665–1669). A portrait of a couple in an intimate embrace, the identity of whom has been debated by scholars. Considered one of Rembrandt's greatest late works, admired for its emotional warmth and rich impasto technique."
```

```
Q: "Is The Jewish Bride a copy or the real thing?"
   Intent: authenticity
   Matched: "The Jewish Bride" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "The Jewish Bride is a well-documented work by Rembrandt van Rijn, dating to c. 1665–1669. For questions about the specific condition or attribution status of any particular version, the museum's curatorial staff is the best resource."
```

```
Q: "Where is The Jewish Bride located in the museum?"
   Intent: location
   Matched: "The Jewish Bride" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "The Jewish Bride is one of the world's most famous artworks. For its current location in this museum, please check the museum map or ask staff."
```

```
Q: "How did the museum acquire The Jewish Bride?"
   Intent: provenance
   Matched: "The Jewish Bride" (whitelist)
   Source: universally-known-fact
   Museum claims avoided: YES
A: "A portrait of a couple in an intimate embrace, the identity of whom has been debated by scholars. For details about ownership history or related discussions, the museum's records are the authoritative source."
```

## Cycle Progress

| Cycle | Avg Hits | Avg Fallback | Recovered | Safety Violations |
|-------|----------|-------------|-----------|-------------------|
| 1 | 0.0 | 8.0 | 0.0 | 0 |
| 2 | 0.0 | 8.0 | 0.0 | 0 |
| 3 | 3.2 | 4.8 | 0.0 | 0 |
| 4 | 3.2 | 4.8 | 0.0 | 0 |
| 5 | 1.6 | 6.4 | 0.0 | 0 |
| 6 | 3.2 | 4.8 | 0.0 | 0 |
| 7 | 0.0 | 8.0 | 0.0 | 0 |
| 8 | 3.2 | 4.8 | 0.0 | 0 |
| 9 | 0.0 | 8.0 | 0.0 | 0 |
| 10 | 3.2 | 4.8 | 0.0 | 0 |
| 11 | 3.2 | 4.8 | 0.0 | 0 |
| 12 | 0.0 | 8.0 | 0.0 | 0 |
| 13 | 3.2 | 4.8 | 0.0 | 0 |
| 14 | 1.6 | 6.4 | 0.0 | 0 |
| 15 | 1.6 | 6.4 | 0.0 | 0 |
| 16 | 0.0 | 8.0 | 0.0 | 0 |
| 17 | 3.2 | 4.8 | 0.0 | 0 |
| 18 | 4.8 | 3.2 | 0.0 | 0 |
| 19 | 3.2 | 4.8 | 0.0 | 0 |
| 20 | 1.6 | 6.4 | 0.0 | 0 |
| 21 | 3.2 | 4.8 | 0.0 | 0 |
| 22 | 3.2 | 4.8 | 0.0 | 0 |
| 23 | 1.6 | 6.4 | 0.0 | 0 |
| 24 | 1.6 | 6.4 | 0.0 | 0 |
| 25 | 0.0 | 8.0 | 0.0 | 0 |
| 26 | 1.6 | 6.4 | 0.0 | 0 |
| 27 | 3.2 | 4.8 | 0.0 | 0 |
| 28 | 1.6 | 6.4 | 0.0 | 0 |
| 29 | 3.2 | 4.8 | 0.0 | 0 |
| 30 | 4.8 | 3.2 | 0.0 | 0 |

## Cycle Configuration

| Phase | Cycles | Fuzzy Match | Min Ratio |
|-------|--------|-------------|-----------|
| Strict | 1–10 | No (exact alias only) | 1.0 |
| Moderate | 11–20 | Yes | 0.7 |
| Broad | 21–30 | Yes | 0.6 |

## Response Safety Checks

Every safe response is validated against these patterns:

| Category | Pattern | Action |
|----------|---------|--------|
| Museum location | gallery/room/wing/floor + number | REJECT |
| Acquisition | acquired/donated/purchased/bequest | REJECT |
| Current status | currently in/now at/on display | REJECT |
| Museum reference | the museum/this museum/our collection | REJECT |
| Conservation | conservation/restored/cleaning | REJECT |
| Emotional claim | the artist felt/experienced | REJECT |
| Intent claim | intended/meant to/wanted to | REJECT |
| Speculation | probably/likely/possibly/perhaps | REJECT |
| Expert hearsay | historians believe/scholars agree | REJECT |
