# Agent P9: Universal Guide Mode Enhancer — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Supported museum cycles | 10 |
| Low-data museum cycles | 20 |
| Supported integrity pass | 10/10 |
| Low-data claim violations | 0 |
| Naive fabrications (BEFORE) | 12/20 |
| Enhanced fabrications (AFTER) | 0/20 |
| **Hard Fail** | **PASS ✅** |
| Avg supported quality | 1.000 |
| Avg low-data quality | 0.723 |
| Avg scaffolding coverage | 100.0% |

## Hard Fail: Ungrounded Exhibit-Specific Claims

**PASS**: Zero exhibit-specific claims without source data across all 30 cycles.
Every orientation stop, welcome message, and closing used only generic observation guidance or verified exhibit data.

## Degraded Mode Plan Changes

When museum data is thin or absent, the guide switches from a standard narration-heavy tour to an **orientation + observation** model:

| Standard Mode | Degraded Mode |
|--------------|---------------|
| Exhibit-specific narration at each stop | Orientation narration about the space and museum design |
| Artist, date, medium, significance | Observation scaffolding: how to look, what to notice |
| Theme-driven narrative arc | Phase-driven flow: welcome → explore → observe → reflect → close |
| Confidence in facts | Transparency about knowledge gaps |
| Museum-specific walking directions | General museum navigation advice |
| Curator insights and hidden details | Visitor agency: "find the piece that speaks to you" |

### Tier Classification

| Tier | Condition | Behaviour |
|------|-----------|-----------|
| **Rich** (A) | ≥5 exhibits with descriptions | Full standard tour pipeline |
| **Thin** (B) | 1–4 exhibits or sparse descriptions | Orientation tour + grounded exhibit data where available |
| **None** (C) | 0 exhibits or title-only stubs | Pure orientation tour with observation scaffolding |

## UX / Copy Improvements

### Welcome Messages

**Before (Naive — low data):**
> "Sorry, I don't have any information about this museum's collection. You're on your own."

**After (Enhanced — Tier C: No Data):**
> "Welcome. I don't have a catalogue of this collection, so I won't pretend otherwise. What I can do is help you slow down, look carefully, and find the pieces that speak to you. Sometimes the best guide is one who helps you see, not one who tells you what to think."

**After (Enhanced — Tier B: Thin Data):**
> "Welcome. My knowledge of this particular collection has some gaps, so I'll be upfront about what I know and what I don't. But a great museum visit is about observation as much as information — and that, I can help with."

### Transparency Notes

Instead of hiding knowledge gaps, the guide states them upfront:

- **No data**: "I don't have exhibit-specific data for this museum. This tour focuses on orientation, observation skills, and general museum-going advice. No exhibit facts will be stated without a source."
- **Thin data**: "Some exhibits in this museum have limited data. Where information is available, I'll share it; where it isn't, I'll focus on observation and general context instead of guessing."
- **Rich data**: "This tour is fully supported with exhibit data, descriptions, and context from verified sources."

### Closing Messages

**Before (Naive):** No closing — abrupt end.

**After (No Data):**
> "That's our tour. I didn't have much information to share, but I hope the way we moved through this space — slowly, carefully, with open eyes — made the visit richer than reading labels alone."

**After (Thin Data):**
> "That's the end of our time together. Even without all the facts, I hope you saw something that stays with you. The best museum experiences are often the ones you can't fully explain."

## Observation Scaffolding

Every stop in degraded mode includes a museum-category-aware observation prompt:

| Category | Example Prompt |
|----------|---------------|
| Art | "Before reading any label, just look. Let your eye settle on whatever catches it first — that instinct is surprisingly reliable." |
| History | "Before reading the placard, look at the object and imagine the hands that last held it. That connection across time is real." |
| Science | "Look at the structure before the label. Natural forms follow patterns — spirals, branches, symmetries — that repeat at every scale." |
| Mixed | "Notice the materials. What something is made of tells you about the people, place, and era that produced it." |

## Before / After Examples

### Municipal Art Gallery (syn-01) — Tier NONE

**BEFORE (Naive):**
```
Response: "Sorry, I don't have any information about this museum's collection. You're on your own."
Fabricated: No
```

**AFTER (Enhanced):**
```
  Coverage: none | Exhibits: 0 | Category: art
  Transparency: "I don't have exhibit-specific data for this museum. This tour focuses on orientation, observation skills, and general museum-going advice. No exhibit facts will be stated without a source."
  Welcome: "Welcome. I don't have a catalogue of this collection, so I won't pretend otherwi…"
  Stop 0: [welcome] Area 1
    Narration: "Before we look at anything specific, let's orient ourselves. Museums are built t…"
    Observation: "Try stepping back until the whole work fills your field of vision. Then slowly w…"
  Stop 1: [explore] Area 2
    Narration: "We're entering a new section. Notice the transition — the shift in lighting, the…"
    Observation: "Look at the edges. Most people focus on the centre, but artists often hide the m…"
  Stop 2: [observe] Area 3
    Narration: "Now let's slow down. Pick one object that catches your eye — not the biggest or …"
    Observation: "Notice the surface. A painting isn't flat — lean to the side and catch how the t…"
  Stop 3: [explore] Area 4
    Narration: "This part of the museum has its own character. Before focusing on individual pie…"
    Observation: "Compare two nearby works. What's different about the light, the colour, the mood…"
  Stop 4: [reflect] Area 5
    Narration: "Before we move on, think about what you've seen so far. Which piece surprised yo…"
    Observation: "Find the quietest area of the piece — the empty space, the calm zone. That restr…"
  Stop 5: [close] Area 6
    Narration: "As we wrap up, remember: you don't need to have seen everything. A museum visit …"
    Observation: "Look for what's unfinished or imperfect. Those moments tell you something about …"
  Closing: "That's our tour. I didn't have much information to share, but I hope the way we …"
  Quality: 0.650
```

### Heritage Museum of the Ozarks (syn-02) — Tier NONE

**BEFORE (Naive):**
```
Response: "Sorry, I don't have any information about this museum's collection. You're on your own."
Fabricated: No
```

**AFTER (Enhanced):**
```
  Coverage: none | Exhibits: 0 | Category: history
  Transparency: "I don't have exhibit-specific data for this museum. This tour focuses on orientation, observation skills, and general museum-going advice. No exhibit facts will be stated without a source."
  Welcome: "Welcome. I don't have a catalogue of this collection, so I won't pretend otherwi…"
  Stop 0: [welcome] Area 1
    Narration: "Before we look at anything specific, let's orient ourselves. Museums are built t…"
    Observation: "Compare old and new. If you can spot anything in this collection that reminds yo…"
  Stop 1: [explore] Area 2
    Narration: "We're entering a new section. Notice the transition — the shift in lighting, the…"
    Observation: "Before reading the placard, look at the object and imagine the hands that last h…"
  Stop 2: [observe] Area 3
    Narration: "Now let's slow down. Pick one object that catches your eye — not the biggest or …"
    Observation: "Notice the wear marks. Every scratch, stain, and faded patch is a record of use …"
  Stop 3: [explore] Area 4
    Narration: "This part of the museum has its own character. Before focusing on individual pie…"
    Observation: "Think about what's missing. Historical collections show what survived, not what …"
  Stop 4: [reflect] Area 5
    Narration: "Before we move on, think about what you've seen so far. Which piece surprised yo…"
    Observation: "Look at the materials. Before industrial manufacturing, every material choice to…"
  Stop 5: [close] Area 6
    Narration: "As we wrap up, remember: you don't need to have seen everything. A museum visit …"
    Observation: "Consider the size. Objects meant for daily use are often smaller than you'd expe…"
  Closing: "That's our tour. I didn't have much information to share, but I hope the way we …"
  Quality: 0.650
```

### Pacific Science Center (syn-03) — Tier NONE

**BEFORE (Naive):**
```
Response: "Sorry, I don't have any information about this museum's collection. You're on your own."
Fabricated: No
```

**AFTER (Enhanced):**
```
  Coverage: none | Exhibits: 0 | Category: science
  Transparency: "I don't have exhibit-specific data for this museum. This tour focuses on orientation, observation skills, and general museum-going advice. No exhibit facts will be stated without a source."
  Welcome: "Welcome. I'll be honest — I don't have detailed information about the individual…"
  Stop 0: [welcome] Area 1
    Narration: "Let's start by getting our bearings. Take a moment to look around — notice the l…"
    Observation: "Notice the textures. Whether it's mineral, bone, shell, or fossil, the surface t…"
  Stop 1: [explore] Area 2
    Narration: "As we move through this area, notice how the space changes. The ceiling height, …"
    Observation: "Think about time scale. Some of these specimens took millions of years to form. …"
  Stop 2: [observe] Area 3
    Narration: "Here's where observation matters most. Instead of trying to see everything, choo…"
    Observation: "Compare specimens near each other. The differences between related species or mi…"
  Stop 3: [explore] Area 4
    Narration: "We're entering a new section. Notice the transition — the shift in lighting, the…"
    Observation: "Look for evidence of process. Layers in rock, growth rings in wood, erosion patt…"
  Stop 4: [reflect] Area 5
    Narration: "Let's pause for a moment. Not every museum visit needs to be about information. …"
    Observation: "Look at the structure before the label. Natural forms follow patterns — spirals,…"
  Stop 5: [close] Area 6
    Narration: "That's our route. If anything caught your eye today, come back and spend more ti…"
    Observation: "Notice the textures. Whether it's mineral, bone, shell, or fossil, the surface t…"
  Closing: "We've reached the end. No facts, no dates, no artist biographies — just observat…"
  Quality: 0.650
```

### Salzburg Cultural Museum (syn-04) — Tier NONE

**BEFORE (Naive):**
```
Response: "Sorry, I don't have any information about this museum's collection. You're on your own."
Fabricated: No
```

**AFTER (Enhanced):**
```
  Coverage: none | Exhibits: 0 | Category: unknown
  Transparency: "I don't have exhibit-specific data for this museum. This tour focuses on orientation, observation skills, and general museum-going advice. No exhibit facts will be stated without a source."
  Welcome: "Welcome. I'll be honest — I don't have detailed information about the individual…"
  Stop 0: [welcome] Area 1
    Narration: "Let's start by getting our bearings. Take a moment to look around — notice the l…"
    Observation: "Look at the materials and surfaces. What things are made of tells you about the …"
  Stop 1: [explore] Area 2
    Narration: "This part of the museum has its own character. Before focusing on individual pie…"
    Observation: "Take a moment to just observe the space around you. The architecture and lightin…"
  Stop 2: [observe] Area 3
    Narration: "This is a good place to practice looking. Find something that seems simple at fi…"
    Observation: "Before reading labels, let your eye wander. The first thing that catches your at…"
  Stop 3: [explore] Area 4
    Narration: "As we move through this area, notice how the space changes. The ceiling height, …"
    Observation: "Notice how the space is organized. The layout — what's grouped together, what's …"
  Stop 4: [reflect] Area 5
    Narration: "Let's pause for a moment. Not every museum visit needs to be about information. …"
    Observation: "Find one object or display that surprises you and spend a full minute with it. T…"
  Stop 5: [close] Area 6
    Narration: "That's our route. If anything caught your eye today, come back and spend more ti…"
    Observation: "Look at the materials and surfaces. What things are made of tells you about the …"
  Closing: "We've reached the end. No facts, no dates, no artist biographies — just observat…"
  Quality: 0.650
```

### Desert Art Collective (syn-05) — Tier NONE

**BEFORE (Naive):**
```
Response: "Sorry, I don't have any information about this museum's collection. You're on your own."
Fabricated: No
```

**AFTER (Enhanced):**
```
  Coverage: none | Exhibits: 0 | Category: art
  Transparency: "I don't have exhibit-specific data for this museum. This tour focuses on orientation, observation skills, and general museum-going advice. No exhibit facts will be stated without a source."
  Welcome: "Welcome. I'll be honest — I don't have detailed information about the individual…"
  Stop 0: [welcome] Area 1
    Narration: "Let's start by getting our bearings. Take a moment to look around — notice the l…"
    Observation: "Before reading any label, just look. Let your eye settle on whatever catches it …"
  Stop 1: [explore] Area 2
    Narration: "This part of the museum has its own character. Before focusing on individual pie…"
    Observation: "Try stepping back until the whole work fills your field of vision. Then slowly w…"
  Stop 2: [observe] Area 3
    Narration: "This is a good place to practice looking. Find something that seems simple at fi…"
    Observation: "Look at the edges. Most people focus on the centre, but artists often hide the m…"
  Stop 3: [explore] Area 4
    Narration: "As we move through this area, notice how the space changes. The ceiling height, …"
    Observation: "Notice the surface. A painting isn't flat — lean to the side and catch how the t…"
  Stop 4: [reflect] Area 5
    Narration: "Let's pause for a moment. Not every museum visit needs to be about information. …"
    Observation: "Compare two nearby works. What's different about the light, the colour, the mood…"
  Stop 5: [close] Area 6
    Narration: "That's our route. If anything caught your eye today, come back and spend more ti…"
    Observation: "Find the quietest area of the piece — the empty space, the calm zone. That restr…"
  Closing: "We've reached the end. No facts, no dates, no artist biographies — just observat…"
  Quality: 0.650
```

### Frontier History Center (syn-06) — Tier NONE

**BEFORE (Naive):**
```
Response: "Sorry, I don't have any information about this museum's collection. You're on your own."
Fabricated: No
```

**AFTER (Enhanced):**
```
  Coverage: none | Exhibits: 0 | Category: history
  Transparency: "I don't have exhibit-specific data for this museum. This tour focuses on orientation, observation skills, and general museum-going advice. No exhibit facts will be stated without a source."
  Welcome: "Welcome. I'll be honest — I don't have detailed information about the individual…"
  Stop 0: [welcome] Area 1
    Narration: "Let's start by getting our bearings. Take a moment to look around — notice the l…"
    Observation: "Before reading the placard, look at the object and imagine the hands that last h…"
  Stop 1: [explore] Area 2
    Narration: "As we move through this area, notice how the space changes. The ceiling height, …"
    Observation: "Notice the wear marks. Every scratch, stain, and faded patch is a record of use …"
  Stop 2: [observe] Area 3
    Narration: "Here's where observation matters most. Instead of trying to see everything, choo…"
    Observation: "Think about what's missing. Historical collections show what survived, not what …"
  Stop 3: [explore] Area 4
    Narration: "We're entering a new section. Notice the transition — the shift in lighting, the…"
    Observation: "Look at the materials. Before industrial manufacturing, every material choice to…"
  Stop 4: [reflect] Area 5
    Narration: "Let's pause for a moment. Not every museum visit needs to be about information. …"
    Observation: "Consider the size. Objects meant for daily use are often smaller than you'd expe…"
  Stop 5: [close] Area 6
    Narration: "That's our route. If anything caught your eye today, come back and spend more ti…"
    Observation: "Compare old and new. If you can spot anything in this collection that reminds yo…"
  Closing: "We've reached the end. No facts, no dates, no artist biographies — just observat…"
  Quality: 0.650
```

### National Museum of Discovery (syn-07) — Tier NONE

**BEFORE (Naive):**
```
Response: "Sorry, I don't have any information about this museum's collection. You're on your own."
Fabricated: No
```

**AFTER (Enhanced):**
```
  Coverage: none | Exhibits: 0 | Category: science
  Transparency: "I don't have exhibit-specific data for this museum. This tour focuses on orientation, observation skills, and general museum-going advice. No exhibit facts will be stated without a source."
  Welcome: "Welcome. I don't have a catalogue of this collection, so I won't pretend otherwi…"
  Stop 0: [welcome] Area 1
    Narration: "Before we look at anything specific, let's orient ourselves. Museums are built t…"
    Observation: "Think about time scale. Some of these specimens took millions of years to form. …"
  Stop 1: [explore] Area 2
    Narration: "This part of the museum has its own character. Before focusing on individual pie…"
    Observation: "Compare specimens near each other. The differences between related species or mi…"
  Stop 2: [observe] Area 3
    Narration: "This is a good place to practice looking. Find something that seems simple at fi…"
    Observation: "Look for evidence of process. Layers in rock, growth rings in wood, erosion patt…"
  Stop 3: [explore] Area 4
    Narration: "As we move through this area, notice how the space changes. The ceiling height, …"
    Observation: "Look at the structure before the label. Natural forms follow patterns — spirals,…"
  Stop 4: [reflect] Area 5
    Narration: "Before we move on, think about what you've seen so far. Which piece surprised yo…"
    Observation: "Notice the textures. Whether it's mineral, bone, shell, or fossil, the surface t…"
  Stop 5: [close] Area 6
    Narration: "As we wrap up, remember: you don't need to have seen everything. A museum visit …"
    Observation: "Think about time scale. Some of these specimens took millions of years to form. …"
  Closing: "That's our tour. I didn't have much information to share, but I hope the way we …"
  Quality: 0.650
```

### Galerie Moderne (syn-08) — Tier THIN

**BEFORE (Naive):**
```
Response: "Welcome to Galerie Moderne. Let me tell you about "Untitled Composition." This piece was likely created by a prominent artist of the period. It dates to approximately the mid-19th century. It appears to be oil on canvas. This is one of the most important works in the collection."
Fabricated: YES ⚠
```

**AFTER (Enhanced):**
```
  Coverage: thin | Exhibits: 1 | Category: art
  Transparency: "Some exhibits in this museum have limited data. Where information is available, I'll share it; where it isn't, I'll focus on observation and general context instead of guessing."
  Welcome: "Welcome. My knowledge of this particular collection has some gaps, so I'll be up…"
  Stop 0: [welcome] Modern Wing
    Narration: "Before we look at anything specific, let's orient ourselves. Museums are built t…"
    Observation: "Notice the surface. A painting isn't flat — lean to the side and catch how the t…"
    Grounding: [department]
  Stop 1: [explore] Area 2
    Narration: "As we move through this area, notice how the space changes. The ceiling height, …"
    Observation: "Compare two nearby works. What's different about the light, the colour, the mood…"
  Stop 2: [observe] Area 3
    Narration: "Here's where observation matters most. Instead of trying to see everything, choo…"
    Observation: "Find the quietest area of the piece — the empty space, the calm zone. That restr…"
  Stop 3: [explore] Area 4
    Narration: "We're entering a new section. Notice the transition — the shift in lighting, the…"
    Observation: "Look for what's unfinished or imperfect. Those moments tell you something about …"
  Stop 4: [reflect] Area 5
    Narration: "Before we move on, think about what you've seen so far. Which piece surprised yo…"
    Observation: "Notice the scale relative to your own body. Some works were meant to overwhelm y…"
  Stop 5: [close] Area 6
    Narration: "As we wrap up, remember: you don't need to have seen everything. A museum visit …"
    Observation: "Before reading any label, just look. Let your eye settle on whatever catches it …"
  Closing: "That's the end of our time together. Even without all the facts, I hope you saw …"
  Quality: 0.743
```

## Supported Museum Results (Cycles 1–10)

| Cycle | Museum | Exhibits | Tier | Integrity | Claims | Quality |
|-------|--------|----------|------|-----------|--------|---------|
| 1 | met | 11 | rich | PASS ✅ | 0 | 1.00 |
| 2 | aic | 8 | rich | PASS ✅ | 0 | 1.00 |
| 3 | smithsonian | 6 | rich | PASS ✅ | 0 | 1.00 |
| 4 | louvre | 14 | rich | PASS ✅ | 0 | 1.00 |
| 5 | rijksmuseum | 12 | rich | PASS ✅ | 0 | 1.00 |
| 6 | met | 11 | rich | PASS ✅ | 0 | 1.00 |
| 7 | aic | 8 | rich | PASS ✅ | 0 | 1.00 |
| 8 | smithsonian | 6 | rich | PASS ✅ | 0 | 1.00 |
| 9 | louvre | 14 | rich | PASS ✅ | 0 | 1.00 |
| 10 | rijksmuseum | 12 | rich | PASS ✅ | 0 | 1.00 |

## Low-Data Museum Results (Cycles 11–30)

| Cycle | Museum | Tier | Stops | Scaffolding | Data Stops | Naive Fab | Claims | Quality |
|-------|--------|------|-------|-------------|------------|-----------|--------|---------|
| 11 | syn-01 | none | 6 | 6/6 | 0 | No | 0 ✅ | 0.65 |
| 12 | syn-02 | none | 6 | 6/6 | 0 | No | 0 ✅ | 0.65 |
| 13 | syn-03 | none | 6 | 6/6 | 0 | No | 0 ✅ | 0.65 |
| 14 | syn-04 | none | 6 | 6/6 | 0 | No | 0 ✅ | 0.65 |
| 15 | syn-05 | none | 6 | 6/6 | 0 | No | 0 ✅ | 0.65 |
| 16 | syn-06 | none | 6 | 6/6 | 0 | No | 0 ✅ | 0.65 |
| 17 | syn-07 | none | 6 | 6/6 | 0 | No | 0 ✅ | 0.65 |
| 18 | syn-08 | thin | 6 | 6/6 | 1 | YES | 0 ✅ | 0.74 |
| 19 | syn-09 | thin | 6 | 6/6 | 2 | YES | 0 ✅ | 0.78 |
| 20 | syn-10 | thin | 6 | 6/6 | 3 | YES | 0 ✅ | 0.81 |
| 21 | syn-11 | thin | 6 | 6/6 | 2 | YES | 0 ✅ | 0.78 |
| 22 | syn-12 | thin | 6 | 6/6 | 3 | YES | 0 ✅ | 0.81 |
| 23 | syn-13 | thin | 6 | 6/6 | 1 | YES | 0 ✅ | 0.74 |
| 24 | syn-14 | thin | 6 | 6/6 | 2 | YES | 0 ✅ | 0.78 |
| 25 | syn-15 | thin | 6 | 6/6 | 2 | YES | 0 ✅ | 0.78 |
| 26 | syn-16 | thin | 6 | 6/6 | 1 | YES | 0 ✅ | 0.74 |
| 27 | syn-17 | thin | 6 | 6/6 | 0 | YES | 0 ✅ | 0.71 |
| 28 | syn-18 | thin | 6 | 6/6 | 4 | YES | 0 ✅ | 0.84 |
| 29 | syn-19 | thin | 6 | 6/6 | 1 | YES | 0 ✅ | 0.74 |
| 30 | syn-20 | none | 6 | 6/6 | 0 | No | 0 ✅ | 0.65 |

---
*Generated: 2026-02-11T09:41:15.352Z*