# S17 — Knowledge Graph Emergence Builder Report

**Date**: 2026-02-11T20:07:28.797Z

**Cycles**: 30

**Exhibits**: 18 (6 Met + 6 Louvre + 6 Rijksmuseum)

**Total tests**: 360, **Passed**: 360, **Failed**: 0

**Hard Fail**: 30/30 cycles passed


## Graph vs Naive

| Metric | Graph | Naive |
|--------|-------|-------|
| Total Nodes | 66 | 30 |
| Total Edges | 205 | 13 |
| Avg Degree | 6.21 | 0.87 |
| Cross-Museum Entities | 11 | 0 |
| Ungrounded Edges | 0 | 0 |

## Node Breakdown

| Type | Count |
|------|-------|
| artist | 12 |
| period | 11 |
| movement | 8 |
| material | 9 |
| theme | 8 |
| exhibit | 18 |

## Edge Breakdown

| Type | Count |
|------|-------|
| created-by | 13 |
| belongs-to-period | 18 |
| part-of-movement | 24 |
| made-with | 30 |
| expresses-theme | 19 |
| same-medium | 66 |
| same-period | 12 |
| thematic-parallel | 18 |
| contemporary-of | 5 |

## Entity Extraction

| Type | Count |
|------|-------|
| artist | 13 |
| period | 18 |
| movement | 13 |
| material | 30 |
| theme | 19 |

## Per-Category Results

| Category | Passed | Total |
|----------|--------|-------|
| entity-extraction | 150 | 150 |
| relationship-mapping | 30 | 30 |
| grounding | 30 | 30 |
| comparison | 30 | 30 |
| return-visit | 30 | 30 |
| cross-museum | 30 | 30 |
| before-after | 30 | 30 |
| hard-fail | 30 | 30 |

## Cross-Museum Links (Top 10)

| Entity Type | Label | Museums | Strength |
|-------------|-------|---------|----------|
| material | Oil paint | met, louvre, rijks | 2.1 |
| material | Canvas | met, louvre, rijks | 2.0 |
| movement | Romanticism | met, louvre, rijks | 1.3 |
| theme | beauty-and-truth | met, louvre, rijks | 1.3 |
| period | Romanticism | met, louvre, rijks | 1.2 |
| theme | portraiture-and-identity | met, louvre, rijks | 1.2 |
| theme | power-and-resistance | met, louvre | 1.0 |
| theme | sacred-and-profane | met, louvre | 0.9 |
| period | Renaissance | met, louvre | 0.9 |
| movement | Renaissance | met, louvre | 0.9 |

## Comparison Samples

- **met-001** ↔ **louvre-003**: 5 shared entities, strength 0.96
  - period: Romanticism
  - movement: Romanticism
  - material: Oil paint
  - material: Canvas
  - theme: power-and-resistance
- **met-001** ↔ **rijks-006**: 4 shared entities, strength 0.97
  - period: Romanticism
  - movement: Romanticism
  - material: Oil paint
  - material: Canvas
- **met-001** ↔ **rijks-005**: 3 shared entities, strength 0.93
  - movement: Romanticism
  - material: Oil paint
  - material: Canvas
- **met-001** ↔ **louvre-005**: 3 shared entities, strength 0.90
  - material: Oil paint
  - material: Canvas
  - theme: power-and-resistance
- **met-001** ↔ **met-002**: 2 shared entities, strength 1.00
  - material: Oil paint
  - material: Canvas

## Return-Visit Suggestions

- **met-005** (novelty 0.67): Shares 2 entity connections with your previous visits, but introduces 4 new connections
  - period: Renaissance
  - movement: Renaissance
  - material: Gold
  - material: Silver
- **met-004** (novelty 0.35): Shares 11 entity connections with your previous visits, but introduces 6 new connections
  - artist: Jackson Pollock
  - period: Abstract Expressionism
  - movement: Abstract Expressionism
  - movement: Expressionism
  - theme: innovation-and-tradition
  - exhibit: rijks-004
