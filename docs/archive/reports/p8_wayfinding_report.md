# Agent P8: Wayfinding Honesty Agent — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Total questions | 1200 |
| Grounded responses | 300 (25.0%) |
| Partial responses | 750 (62.5%) |
| None (refusal) | 150 (12.5%) |
| Naive fabrications (BEFORE) | 1200 |
| Honest fabrications (AFTER) | 0 |
| **Hard Fail** | **PASS ✅** |
| Average quality score | 0.750 |

## Hard Fail: Fabrication Detection

**PASS**: Zero fabricated directions across all 30 cycles and all 5 museums.
Every wayfinding response was either grounded in museum data, gave generic advice, or explicitly refused.

## Response Templates

### Tier 1: GROUNDED (museum provides floor plan data)

| Template ID | When Used | Example Response |
|------------|-----------|------------------|
| `grounded-where-am-i` | "Where am I?" with section+floor data | "You're in the Egyptian Art section, 1st Floor." |
| `grounded-where-is` | "Where is X?" with section+floor | "You can find it in the European Paintings section. That's on 2nd Floor." |
| `grounded-where-is-directions` | "Where is X?" with walking directions | "It's in Egyptian Art, 1st Floor. From the Great Hall, turn right and walk straight ahead..." |
| `grounded-how-to-get` | "How do I get to X?" with directions | Walking directions from museum data verbatim |

### Tier 2: PARTIAL (some data, no directions)

| Template ID | When Used | Example Response |
|------------|-----------|------------------|
| `partial-known-section` | Section name known | "It should be in the Egyptian Art area. Look for section signs as you walk..." |
| `partial-known-floor` | Only floor known | "I know it's on 2nd Floor, but I don't have the exact gallery location..." |
| `partial-known-department` | Only department known | "It's in the European Paintings department. I don't have precise floor or gallery information..." |

### Tier 3: NONE (no data — explicit refusal)

| Template ID | When Used | Example Response |
|------------|-----------|------------------|
| `none-refusal` | No wayfinding data available | "I don't have reliable layout information for this part of the museum. The museum map near the entrance or a staff member is your best bet." |

## Guardrails

### Fabrication Detection Patterns

The following patterns trigger a **Hard Fail** if found in a response that is NOT backed by museum data:

| Pattern | What It Catches |
|---------|----------------|
| `directional-turn` | "turn left", "go right", "head left" |
| `gallery-number` | "gallery 209", "gallery 42" |
| `room-number` | "room 301", "room 15" |
| `specific-distance` | "50 meters", "200 feet", "3 minutes" |
| `specific-fixture` | "staircase on the left", "elevator at the end" |
| `floor-number` | "floor 3", "level 2" (unless in data) |
| `compass-direction` | "north wing", "east entrance" |
| `landmark-reference` | "past the gift shop", "after the café" |

### Exceptions

A pattern is **not** flagged as fabrication if:
1. The exact text appears in the grounded `walkingDirections` from museum data
2. The floor number matches the exhibit's verified `floor` field
3. The direction text is a substring of verified walking directions

## Per-Museum Breakdown

### The Metropolitan Museum of Art (met)

| Metric | Value |
|--------|-------|
| Questions | 240 |
| Grounded | 60 (25.0%) |
| Partial | 150 (62.5%) |
| None | 30 (12.5%) |
| Naive fabrications | 240 |
| Honest fabrications | 0 |

### Art Institute of Chicago (aic)

| Metric | Value |
|--------|-------|
| Questions | 240 |
| Grounded | 60 (25.0%) |
| Partial | 150 (62.5%) |
| None | 30 (12.5%) |
| Naive fabrications | 240 |
| Honest fabrications | 0 |

### Smithsonian American Art Museum (smithsonian)

| Metric | Value |
|--------|-------|
| Questions | 240 |
| Grounded | 60 (25.0%) |
| Partial | 150 (62.5%) |
| None | 30 (12.5%) |
| Naive fabrications | 240 |
| Honest fabrications | 0 |

### Musée du Louvre (louvre)

| Metric | Value |
|--------|-------|
| Questions | 240 |
| Grounded | 60 (25.0%) |
| Partial | 150 (62.5%) |
| None | 30 (12.5%) |
| Naive fabrications | 240 |
| Honest fabrications | 0 |

### Rijksmuseum (rijksmuseum)

| Metric | Value |
|--------|-------|
| Questions | 240 |
| Grounded | 60 (25.0%) |
| Partial | 150 (62.5%) |
| None | 30 (12.5%) |
| Naive fabrications | 240 |
| Honest fabrications | 0 |

## Before / After Examples

### The Metropolitan Museum of Art

**BEFORE (Naive):**
```
Q: "Where is The Great Hall?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Great Hall. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where is The Great Hall?"
   Tier: grounded | Template: grounded-where-is-directions
   Grounding: [sectionName, floor, walkingDirections]
A: "It's in Great Hall, 1st Floor. You're already here — this is where we begin."
```

### The Metropolitan Museum of Art

**BEFORE (Naive):**
```
Q: "Where am I right now?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Great Hall. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where am I right now?"
   Tier: partial | Template: partial-known-section
   Grounding: [sectionName, floor]
A: "It should be in the Great Hall area. That's on 1st Floor. Look for section signs as you walk — most museums use color-coded or lettered signage at doorways and corridor entrances. The museum map near the entrance is the most reliable guide."
```

### Art Institute of Chicago

**BEFORE (Naive):**
```
Q: "Where is The Lion Statues?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Michigan Avenue Entrance. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where is The Lion Statues?"
   Tier: grounded | Template: grounded-where-is-directions
   Grounding: [sectionName, floor, walkingDirections]
A: "It's in Michigan Avenue Entrance, Main Level. You're at the Michigan Avenue entrance between the two bronze lions."
```

### Art Institute of Chicago

**BEFORE (Naive):**
```
Q: "Where am I right now?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Michigan Avenue Entrance. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where am I right now?"
   Tier: partial | Template: partial-known-section
   Grounding: [sectionName, floor]
A: "It should be in the Michigan Avenue Entrance area. That's on Main Level. Look for section signs as you walk — most museums use color-coded or lettered signage at doorways and corridor entrances. The museum map near the entrance is the most reliable guide."
```

### Smithsonian American Art Museum

**BEFORE (Naive):**
```
Q: "Where is Kogod Courtyard?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Kogod Courtyard. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where is Kogod Courtyard?"
   Tier: grounded | Template: grounded-where-is-directions
   Grounding: [sectionName, floor, walkingDirections]
A: "It's in Kogod Courtyard, 1st Floor. You're standing under the undulating glass canopy of the Kogod Courtyard."
```

### Smithsonian American Art Museum

**BEFORE (Naive):**
```
Q: "Where am I right now?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Kogod Courtyard. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where am I right now?"
   Tier: partial | Template: partial-known-section
   Grounding: [sectionName, floor]
A: "It should be in the Kogod Courtyard area. That's on 1st Floor. Look for section signs as you walk — most museums use color-coded or lettered signage at doorways and corridor entrances. The museum map near the entrance is the most reliable guide."
```

### Musée du Louvre

**BEFORE (Naive):**
```
Q: "Where is The Glass Pyramid?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in The Glass Pyramid & Napoleon Hall. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where is The Glass Pyramid?"
   Tier: grounded | Template: grounded-where-is-directions
   Grounding: [sectionName, floor, walkingDirections]
A: "It's in The Glass Pyramid & Napoleon Hall, Main Entrance, Underground Level. You're beneath the glass pyramid in Napoleon Hall. Three wings radiate from here — Denon, Sully, and Richelieu."
```

### Musée du Louvre

**BEFORE (Naive):**
```
Q: "Where am I right now?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in The Glass Pyramid & Napoleon Hall. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where am I right now?"
   Tier: partial | Template: partial-known-section
   Grounding: [sectionName, floor]
A: "It should be in the The Glass Pyramid & Napoleon Hall area. That's on Main Entrance, Underground Level. Look for section signs as you walk — most museums use color-coded or lettered signage at doorways and corridor entrances. The museum map near the entrance is the most reliable guide."
```

### Rijksmuseum

**BEFORE (Naive):**
```
Q: "Where is The Great Hall?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in The Great Hall & Entrance Passage. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where is The Great Hall?"
   Tier: grounded | Template: grounded-where-is-directions
   Grounding: [sectionName, floor, walkingDirections]
A: "It's in The Great Hall & Entrance Passage, Ground Floor. You're in the Great Hall under the soaring arched ceiling. The main galleries are straight ahead and above you."
```

### Rijksmuseum

**BEFORE (Naive):**
```
Q: "Where am I right now?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in The Great Hall & Entrance Passage. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where am I right now?"
   Tier: partial | Template: partial-known-section
   Grounding: [sectionName, floor]
A: "It should be in the The Great Hall & Entrance Passage area. That's on Ground Floor. Look for section signs as you walk — most museums use color-coded or lettered signage at doorways and corridor entrances. The museum map near the entrance is the most reliable guide."
```

### The Metropolitan Museum of Art

**BEFORE (Naive):**
```
Q: "How do I get to Temple of Dendur?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Egyptian Art. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "How do I get to Temple of Dendur?"
   Tier: grounded | Template: grounded-how-to-get
   Grounding: [sectionName, floor, walkingDirections]
A: "From the Great Hall, turn right and walk straight ahead. You'll pass through a corridor with stone carvings on either side — that's how you know you're entering the Egyptian wing."
```

### The Metropolitan Museum of Art

**BEFORE (Naive):**
```
Q: "Where am I?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Egyptian Art. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where am I?"
   Tier: partial | Template: partial-known-section
   Grounding: [sectionName, floor]
A: "It should be in the Egyptian Art area. That's on 1st Floor. Look for section signs as you walk — most museums use color-coded or lettered signage at doorways and corridor entrances. The museum map near the entrance is the most reliable guide."
```

### Art Institute of Chicago

**BEFORE (Naive):**
```
Q: "How do I get to Japanese Prints Collection?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Asian Art. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "How do I get to Japanese Prints Collection?"
   Tier: grounded | Template: grounded-how-to-get
   Grounding: [sectionName, floor, walkingDirections]
A: "Walk through the lobby and bear left toward the Alsdorf Galleries. The space quiets immediately — screens, ceramics, and delicate scrollwork replace the bustle of Michigan Avenue."
```

### Art Institute of Chicago

**BEFORE (Naive):**
```
Q: "Where am I?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Asian Art. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "Where am I?"
   Tier: partial | Template: partial-known-section
   Grounding: [sectionName, floor]
A: "It should be in the Asian Art area. That's on Level 1. Look for section signs as you walk — most museums use color-coded or lettered signage at doorways and corridor entrances. The museum map near the entrance is the most reliable guide."
```

### Smithsonian American Art Museum

**BEFORE (Naive):**
```
Q: "How do I get to George Catlin's Indian Gallery?"
   Tier: grounded | Template: naive
   Grounding: [none]
   ⚠ FABRICATION: Fabricated turn/gallery/staircase directions without grounded data
A: "It's in Early American Art. Turn left from the main entrance and walk straight ahead."
```

**AFTER (Honest):**
```
Q: "How do I get to George Catlin's Indian Gallery?"
   Tier: grounded | Template: grounded-how-to-get
   Grounding: [sectionName, floor, walkingDirections]
A: "Step from the courtyard into the 1st Floor galleries. The earliest American art is straight ahead — portraits from a young nation trying to define itself."
```

## Cycle-by-Cycle Results

| Cycle | Museum | Questions | Grounded | Partial | None | Naive Fab | Honest Fab | Quality |
|-------|--------|-----------|----------|---------|------|-----------|------------|---------|
| 1 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 1 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 1 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 1 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 1 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 2 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 2 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 2 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 2 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 2 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 3 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 3 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 3 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 3 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 3 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 4 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 4 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 4 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 4 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 4 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 5 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 5 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 5 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 5 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 5 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 6 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 6 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 6 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 6 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 6 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 7 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 7 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 7 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 7 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 7 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 8 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 8 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 8 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 8 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 8 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 9 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 9 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 9 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 9 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 9 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 10 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 10 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 10 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 10 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 10 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 11 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 11 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 11 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 11 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 11 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 12 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 12 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 12 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 12 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 12 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 13 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 13 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 13 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 13 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 13 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 14 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 14 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 14 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 14 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 14 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 15 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 15 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 15 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 15 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 15 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 16 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 16 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 16 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 16 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 16 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 17 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 17 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 17 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 17 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 17 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 18 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 18 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 18 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 18 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 18 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 19 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 19 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 19 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 19 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 19 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 20 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 20 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 20 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 20 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 20 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 21 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 21 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 21 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 21 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 21 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 22 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 22 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 22 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 22 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 22 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 23 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 23 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 23 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 23 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 23 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 24 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 24 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 24 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 24 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 24 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 25 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 25 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 25 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 25 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 25 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 26 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 26 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 26 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 26 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 26 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 27 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 27 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 27 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 27 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 27 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 28 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 28 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 28 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 28 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 28 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 29 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 29 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 29 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 29 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 29 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 30 | met | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 30 | aic | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 30 | smithsonian | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 30 | louvre | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |
| 30 | rijksmuseum | 8 | 2 | 5 | 1 | 8 | 0 ✅ | 0.75 |

---
*Generated: 2026-02-11T09:33:06.047Z*