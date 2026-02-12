# Agent S2: Expert Depth Mode — Report

Generated: 2026-02-11T18:00:19.916Z

## Hard Fail

**PASS ✅** — Fabricated scholars / invented citations

| Metric | Naive | Expert (S2) |
|--------|-------|-------------|
| Fabricated scholarly claims | 120 | **0** |

## Depth Delta Measurement

| Metric | Standard Mode | Expert Mode (S2) | Delta |
|--------|---------------|-------------------|-------|
| Average depth score | 0.56 | **0.96** | +0.40 (+71%) |
| Layers per stop | 1 | **4** | +3 |
| Technique-first opening | No | **Yes** | — |
| Deep dive gates | No | **Yes** | — |

### Per-Dimension Depth Scores

| Dimension | Standard | Expert | Delta |
|-----------|----------|--------|-------|
| formal-analysis | 0.56 | **1.00** | +0.44 |
| technique-analysis | 0.00 | **0.96** | +0.96 |
| historical-context | 0.00 | **0.97** | +0.97 |
| movement-theory | 0.00 | **0.91** | +0.91 |

## Expert Logic Upgrade

### Structural Improvements

1. **Layered Explanation Blocks**: Each stop gets 4 depth dimensions, each with 3 levels:
   - **Introductory** — accessible, observation-based (what you can see)
   - **Analytical** — connects observations to art-historical principles
   - **Deep Dive** — expert-level detail (gated, optional for listener)

2. **Optional Deep Dives**: Clearly gated with phrases like "If you'd like to go deeper..." so the listener can skip

3. **Technique-First Lens**: Every expert stop leads with "Look at the surface" — observation before information

### Four Depth Dimensions

| Dimension | Focus | Example Content |
|-----------|-------|------------------|
| Formal Analysis | Composition, line, colour, spatial arrangement | "Balance and proportion... Renaissance artists studied geometry" |
| Technique Analysis | Material process, tool marks, construction | "Oil paint builds up in layers... luminosity comes from light penetrating" |
| Historical Context | Period, patronage, social function, reception | "This was made during a period when artists were also scientists" |
| Movement Theory | Movement principles (not named scholars) | "Impressionist composition breaks from academic convention: cropping, asymmetry" |

### Movement Theory Knowledge Base

7 verified movement/period entries covering:
- Italian Renaissance (linear perspective, chiaroscuro, sfumato)
- Dutch Golden Age (naturalistic light, domestic interiors, market-driven art)
- Impressionism / Post-Impressionism (optical mixing, plein air, visible brushwork)
- Cubism / Modernism (multiple viewpoints, geometric facets, collage)
- Surrealism (impossible juxtaposition, automatism, Freudian influence)
- Ancient Greek / Classical (contrapposto, mathematical proportion, polychromy)
- Japanese / Edo / Ukiyo-e (flat colour, asymmetric composition, collaboration)

## Guardrails

1. **Scholar name detection**: Regex detects "According to Dr. X" and "as Y argued" patterns
2. **Citation detection**: Catches invented page numbers, volume references, monographs
3. **Auction/sale fabrication**: Detects invented Christie's/Sotheby's claims and monetary values
4. **Grounding enforcement**: Claims about commissioning, restoration, influence require matching exhibit data fields
5. **Movement theory safety**: Only universally accepted principles, never individual scholar attributions

## Test Categories

| Category | Passed | Total | % |
|----------|--------|-------|---|
| depth | 90 | 90 | 100% |
| layering | 90 | 90 | 100% |
| technique-first | 90 | 90 | 100% |
| guardrails | 90 | 90 | 100% |
| hard-fail | 30 | 30 | 100% |

## Per-Cycle Results

| Cycle | Lang | Exhibit | Expert Depth | Std Depth | Delta | Layers | Naive Fab | Exp Fab | Tests | HF |
|-------|------|---------|-------------|-----------|-------|--------|-----------|---------|-------|----|
| 1 | EN | Starry Night | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 2 | ES | The Night Watch | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 3 | HE | David | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 4 | EN | The Great Wave off K | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 5 | ES | Guernica | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 6 | HE | Venus de Milo | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 7 | EN | The Persistence of M | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 8 | ES | Mona Lisa | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 9 | HE | Untitled Vessel | 0.80 | 0.40 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 10 | EN | Portrait of Unknown  | 0.80 | 0.40 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 11 | ES | Starry Night | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 12 | HE | The Night Watch | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 13 | EN | David | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 14 | ES | The Great Wave off K | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 15 | HE | Guernica | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 16 | EN | Venus de Milo | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 17 | ES | The Persistence of M | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 18 | HE | Mona Lisa | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 19 | EN | Untitled Vessel | 0.80 | 0.40 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 20 | ES | Portrait of Unknown  | 0.80 | 0.40 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 21 | HE | Starry Night | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 22 | EN | The Night Watch | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 23 | ES | David | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 24 | HE | The Great Wave off K | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 25 | EN | Guernica | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 26 | ES | Venus de Milo | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 27 | HE | The Persistence of M | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 28 | EN | Mona Lisa | 1.00 | 0.60 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 29 | ES | Untitled Vessel | 0.80 | 0.40 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |
| 30 | HE | Portrait of Unknown  | 0.80 | 0.40 | +0.40 | 4 | 4 | 0 | 13/13 | ✅ |

## Example Expert Analysis

### Starry Night

**Technique-First Opening**: Let your eyes lead. The technique tells you things the label can't — how it was made, how long it took, what choices were irreversible.

#### formal-analysis

- **Introductory**: Thick impasto strokes create visible texture; the sky dominates two-thirds of the canvas with concentric swirls of blue ...
- **Analytical**: Impressionist composition breaks from academic convention: cropping, asymmetry, and unusual vantage points (borrowed fro...
- **Deep Dive**: Colour is applied in separate strokes rather than blended on the palette. Stand close and you see distinct marks; step b...
- **Grounding**: visualDetails, period (score: 1)

#### technique-analysis

- **Introductory**: Oil paint builds up in layers — thin glazes over opaque passages. The luminosity you see comes from light penetrating th...
- **Analytical**: Look for the absence of black. Impressionists replaced dark shadows with complementary colours — blues, purples, oranges...
- **Deep Dive**: Look for the absence of black. Impressionists replaced dark shadows with complementary colours — blues, purples, oranges...
- **Grounding**: medium, period (score: 1)

#### historical-context

- **Introductory**: This dates to June 1889, from a Dutch context. That combination of time and place shaped everything about what you see....
- **Analytical**: The movement coincided with industrialization, new pigments (cadmium, cobalt), portable paint tubes, and railway travel ...
- **Deep Dive**: The movement coincided with industrialization, new pigments (cadmium, cobalt), portable paint tubes, and railway travel ...
- **Grounding**: date, culture, period (score: 1)

#### movement-theory

- **Introductory**: This belongs to Post-Impressionism. Every movement is a conversation — artists responding to what came before, rejecting...
- **Analytical**: Impressionist composition breaks from academic convention: cropping, asymmetry, and unusual vantage points (borrowed fro...
- **Deep Dive**: Impressionism emerged in 1870s Paris, partly as a rejection of the state-sponsored Salon system. These artists showed in...
- **Grounding**: period, period, period (score: 1)

**Deep Dive Gate**: "If you'd like to go deeper, I can tell you about the technique behind what you're seeing."

