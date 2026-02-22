# GLOBAL COLD-START EXPANSION REPORT

## Global Cold-Start Expansion Agent — v1.0

**Date:** 2026-02-10
**Objective:** Expand the number of museums that pass the cold-start gate while preserving all v1 invariants.
**Constraint:** No guessing. No lowered thresholds. No relaxed provenance. Every invariant holds.

---

## CURRENT STATE BASELINE

### Data Tier Architecture

| Tier | Requirements | Can Generate Tour? | Count |
|------|-------------|-------------------|-------|
| **Full** | Curated sections + live API sync | Yes (verified) | 1 (AIC) |
| **Partial** | Curated sections in `museum-data.ts` | Yes (with uncertainty disclaimer) | 4 (Met, AIC, Smithsonian, Louvre) |
| **Profile-only** | Entry in `museum-profiles.ts` (no sections) | No — fails `getMuseum()` check | 18 |
| **Listed** | Entry in `world-museums.ts` only | No — "listed" tier refuses | 90+ |
| **Unknown** | Not in any directory | No — hard refusal | Infinite |

### Invariant-Imposed Thresholds (LOCKED)

- `isSnapshotSufficient()`: min 5 exhibits with descriptions, at least 1 open gallery
- `MIN_STOPS` in tour-quality-gate: 6 stops minimum
- `assessMuseumCoverage()`: requires `getMuseum()` to return data (curated sections) to be `partial` or `full`
- INV-3: System MUST refuse rather than guess
- INV-4: Every claim needs provenance. `ai_inference` capped at 25.

### The Critical Gate

The bottleneck is `assessMuseumCoverage()` in `live-museum-data.ts`. To move from "listed" (refuses) to "partial" (generates tour), a museum needs an entry in `museum-data.ts` with:
1. Museum identity (name, city, character)
2. At least 6 sections with `walkingOrder` and `adjacentTo`
3. At least 6 highlights per section (titles, descriptions, provenance)
4. At least 30 total cataloged artworks for quality tour

---

## 30-CYCLE EXPANSION ANALYSIS

### STRATEGY A: API-Driven Elevation (Listed → Partial → Full)

Museums with public collection APIs where exhibit data can be fetched automatically with `museum-verified` provenance.

---

#### Cycle 1: Rijksmuseum (Amsterdam, Netherlands)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Full |
| **API available** | Yes — `data.rijksmuseum.nl/api` (CC-BY, free key, 800K objects, gallery data) |
| **Data quality** | A — rich metadata, gallery locations, images, dates, artists |
| **Minimum data to unlock** | Build `rijksmuseum-provider.ts` mirroring `aic-provider.ts`. Map their gallery IDs to sections. |
| **Automatically obtainable?** | **Yes** — API returns department, gallery, artist, title, date, medium, image, description for every object |
| **Elevation path** | Listed → Full (skip partial — API gives museum-verified data) |
| **Effort** | Medium — provider implementation (~1 day) |
| **Invariant impact** | None. API data provenance = `museum-verified`. |

---

#### Cycle 2: Cleveland Museum of Art (Cleveland, USA)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Full |
| **API available** | Yes — `openaccess-api.clevelandart.org` (CC0, 64K records, gallery locations) |
| **Data quality** | A — includes gallery numbers, wall descriptions, current display status |
| **Minimum data to unlock** | Build `cleveland-provider.ts`. API includes `current_location` field (gallery number). |
| **Automatically obtainable?** | **Yes** — API provides gallery, on-display status, detailed descriptions |
| **Elevation path** | Listed → Full |
| **Effort** | Medium (~1 day) |
| **Invariant impact** | None. |

---

#### Cycle 3: Metropolitan Museum of Art (New York, USA)

| Field | Value |
|-------|-------|
| **Current tier** | Partial (curated sections exist) |
| **Target tier** | Full |
| **API available** | Yes — `metmuseum.github.io` (CC0, 470K+ objects, gallery numbers) |
| **Data quality** | A — gallery numbers, departments, dates, artists, images, dimensions |
| **Minimum data to unlock** | Build `met-provider.ts`. Map API gallery numbers to existing section IDs. |
| **Automatically obtainable?** | **Yes** — API includes `GalleryNumber` field mapping directly to physical galleries |
| **Elevation path** | Partial → Full |
| **Effort** | Medium (~1 day, section mapping already exists) |
| **Invariant impact** | None. Existing curated data is enhanced, not replaced. |

---

#### Cycle 4: Victoria and Albert Museum (London, UK)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Full |
| **API available** | Yes — `api.vam.ac.uk` (1M+ records, gallery data, IIIF images) |
| **Data quality** | A — gallery numbers, object types, materials, places, descriptions |
| **Minimum data to unlock** | Build `vam-provider.ts`. V&A API returns gallery/room locations per object. |
| **Automatically obtainable?** | **Yes** |
| **Elevation path** | Listed → Full |
| **Effort** | Medium (~1 day) |
| **Invariant impact** | None. |

---

#### Cycle 5: Smithsonian American Art Museum (Washington D.C., USA)

| Field | Value |
|-------|-------|
| **Current tier** | Partial (curated sections exist) |
| **Target tier** | Full |
| **API available** | Yes — `api.si.edu` (5.1M items across all Smithsonian museums) |
| **Data quality** | A — rich metadata, CC0 images |
| **Minimum data to unlock** | Build `smithsonian-provider.ts`. Filter by unit_code for SAAM. |
| **Automatically obtainable?** | **Yes** |
| **Elevation path** | Partial → Full |
| **Effort** | Medium (~1 day) |
| **Invariant impact** | None. |

---

#### Cycle 6: Harvard Art Museums (Cambridge, USA)

| Field | Value |
|-------|-------|
| **Current tier** | Not in directory |
| **Target tier** | Full |
| **API available** | Yes — `api.harvardartmuseums.org` (250K+ objects, gallery data) |
| **Data quality** | A — gallery, floor, on-display status, descriptions |
| **Minimum data to unlock** | Add to `world-museums.ts` + build `harvard-provider.ts` |
| **Automatically obtainable?** | **Yes** |
| **Elevation path** | Unknown → Full |
| **Effort** | Medium-High (new museum + provider, ~1.5 days) |
| **Invariant impact** | None. |

---

### STRATEGY B: Profile-to-Curated Elevation (Listed → Partial)

Museums with `MuseumProfile` entries (highlights, famous works, descriptions) that can be converted into `museum-data.ts` section entries using published gallery maps and collection data from official websites.

---

#### Cycle 7: MoMA (New York, USA)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Partial |
| **Public API** | Yes — MoMA has a GitHub dataset (140K+ artworks) but no live gallery API |
| **Data obtainable?** | Partially — MoMA's floor plans and permanent collection are well-documented on moma.org. Gallery numbers published. |
| **Minimum data to unlock** | Create curated section data: 6+ galleries mapped with 30+ highlights from official website/publications |
| **Elevation path** | Listed → Partial |
| **Effort** | Low-Medium (~4-6 hours of curation) |
| **Invariant impact** | None. Provenance = `curated-verified`. Disclaimers active. |

---

#### Cycle 8: British Museum (London, UK)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Partial |
| **Public API** | The BM has a collection search (`britishmuseum.org/collection`) but no public REST API with gallery data |
| **Data obtainable?** | Partially — Room numbers and key objects are published in the museum's online room guides |
| **Minimum data to unlock** | Curate 6+ rooms (Egyptian, Greek/Roman, Assyrian, Medieval, Enlightenment, Prints) with published highlights |
| **Elevation path** | Listed → Partial |
| **Effort** | Medium (~6-8 hours) |
| **Invariant impact** | None. |

---

#### Cycle 9: Museo del Prado (Madrid, Spain)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Partial |
| **Public API** | The Prado has a collection search. No public REST API. |
| **Data obtainable?** | Yes — Room-by-room guide published on museodelprado.es. Famous works with room numbers documented. |
| **Minimum data to unlock** | Curate 6+ rooms (Velazquez, Goya, El Greco, Italian, Flemish, Drawings) with published room assignments |
| **Elevation path** | Listed → Partial |
| **Effort** | Medium (~6-8 hours) |
| **Invariant impact** | None. |

---

#### Cycle 10: Uffizi Gallery (Florence, Italy)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Partial |
| **Public API** | No public API |
| **Data obtainable?** | Yes — Uffizi publishes room-by-room guide with major works |
| **Minimum data to unlock** | Curate 6+ rooms (Botticelli Hall, Leonardo, Caravaggio, Raphael, Tribune, etc.) |
| **Elevation path** | Listed → Partial |
| **Effort** | Medium (~6-8 hours) |
| **Invariant impact** | None. |

---

#### Cycle 11: Tate Modern (London, UK)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Partial |
| **Public API** | Tate has a GitHub dataset (70K artworks) but limited gallery mapping |
| **Data obtainable?** | Partially — Tate Modern's collection display changes frequently. Permanent collection highlights are documented. |
| **Minimum data to unlock** | Curate by collection theme (Materials and Objects, Poetry and Dream, Media Networks, etc.) |
| **Elevation path** | Listed → Partial |
| **Effort** | Medium (~6-8 hours). Higher maintenance due to rotating displays. |
| **Invariant impact** | None. Must add strong disclaimers about rotating collection. |

---

#### Cycle 12: National Gallery (London, UK)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Partial |
| **Public API** | No public API. Collection search available online. |
| **Data obtainable?** | Yes — Room-by-room guide published. Permanent collection is stable. |
| **Minimum data to unlock** | Curate 6+ rooms by era (Sainsbury Wing Medieval, Early Renaissance, High Renaissance, 17th C, 18th C, Impressionist) |
| **Elevation path** | Listed → Partial |
| **Effort** | Medium (~6-8 hours) |
| **Invariant impact** | None. |

---

#### Cycle 13: Van Gogh Museum (Amsterdam, Netherlands)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Partial |
| **Public API** | No public API |
| **Data obtainable?** | Yes — Small, focused museum. Permanent collection well-documented. Floor-by-floor guide available. |
| **Minimum data to unlock** | Curate 6+ sections by floor/period (Early Works, Paris, Arles, Auvers, Contemporaries, Letters) |
| **Elevation path** | Listed → Partial |
| **Effort** | Low-Medium (~4-6 hours, small focused collection) |
| **Invariant impact** | None. |

---

#### Cycle 14: Musée d'Orsay (Paris, France)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Partial |
| **Public API** | No public API |
| **Data obtainable?** | Yes — Collection organized by floor/movement. Published guides available. |
| **Minimum data to unlock** | Curate 6+ sections (Impressionism, Post-Impressionism, Sculpture, Art Nouveau, Symbolism, Realism) |
| **Elevation path** | Listed → Partial |
| **Effort** | Medium (~6-8 hours) |
| **Invariant impact** | None. |

---

#### Cycle 15: Hermitage Museum (Saint Petersburg, Russia)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Partial |
| **Public API** | The Hermitage has an online collection database |
| **Data obtainable?** | Partially — Massive collection (3M items). Published room guides exist but language barrier (Russian primary). |
| **Minimum data to unlock** | Curate 6+ rooms of permanent collection highlights (Impressionist, Italian, Dutch, Egyptian, Ancient, State Rooms) |
| **Elevation path** | Listed → Partial |
| **Effort** | High (~1-2 days, language/research barriers) |
| **Invariant impact** | None. Must use `curated-verified` provenance. |

---

#### Cycle 16: Vatican Museums (Vatican City)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Partial |
| **Public API** | No public API |
| **Data obtainable?** | Yes — The Vatican Museums route is well-documented. Sistine Chapel, Raphael Rooms, Gallery of Maps, etc. |
| **Minimum data to unlock** | Curate 6+ sections following the standard visitor route |
| **Elevation path** | Listed → Partial |
| **Effort** | Medium (~6-8 hours, route is well-documented) |
| **Invariant impact** | None. Sacred content requires sensitivity detection — INV-9 already covers this. |

---

#### Cycle 17: Guggenheim Bilbao (Bilbao, Spain)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Partial |
| **Public API** | No |
| **Data obtainable?** | Partially — Permanent collection highlights known. Building itself is a feature. Rotating exhibitions change. |
| **Minimum data to unlock** | Curate permanent installations (Richard Serra "The Matter of Time", Jeff Koons "Puppy", Anish Kapoor, etc.) + architecture sections |
| **Elevation path** | Listed → Partial |
| **Effort** | Medium (~6-8 hours) |
| **Invariant impact** | None. Must disclaim rotating exhibitions heavily. |

---

#### Cycle 18: Getty Center (Los Angeles, USA)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Partial |
| **Public API** | Getty has an open content program + collection search with gallery numbers |
| **Data obtainable?** | Yes — Gallery numbers published. Stable permanent collection. |
| **Minimum data to unlock** | Curate 6+ galleries from Getty's published floor plans |
| **Elevation path** | Listed → Partial |
| **Effort** | Medium (~6-8 hours) |
| **Invariant impact** | None. |

---

### STRATEGY C: Open-Data-Driven Expansion (Unlisted → Partial/Full)

Museums not in the directory but with excellent open data.

---

#### Cycle 19: National Gallery of Art (Washington D.C., USA)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (no profile) |
| **Target tier** | Full |
| **Public API** | Yes — NGA has an open access program and IIIF API |
| **Data obtainable?** | Yes — Collection data published on GitHub. Gallery numbers available. |
| **Minimum data to unlock** | Add profile + build provider |
| **Elevation path** | Listed → Full |
| **Effort** | Medium (~1-1.5 days) |
| **Invariant impact** | None. |

---

#### Cycle 20: Walters Art Museum (Baltimore, USA)

| Field | Value |
|-------|-------|
| **Current tier** | Not in directory |
| **Target tier** | Full |
| **Public API** | Yes — `art.thewalters.org/api` (CC0, gallery locations, full metadata) |
| **Data obtainable?** | **Yes** — one of the best museum APIs available |
| **Minimum data to unlock** | Add to directory + build provider |
| **Elevation path** | Unknown → Full |
| **Effort** | Medium (~1.5 days) |
| **Invariant impact** | None. |

---

#### Cycle 21: Cooper Hewitt (New York, USA)

| Field | Value |
|-------|-------|
| **Current tier** | Not in directory |
| **Target tier** | Full |
| **Public API** | Yes — `api.collection.cooperhewitt.org` (Smithsonian, CC0) |
| **Data obtainable?** | **Yes** |
| **Minimum data to unlock** | Add to directory + build provider |
| **Elevation path** | Unknown → Full |
| **Effort** | Medium (~1.5 days) |
| **Invariant impact** | None. |

---

### STRATEGY D: Orientation-Only Expansion (Listed → Orientation)

Museums where data is insufficient for a factual tour but sufficient for an orientation experience (how to navigate, what to notice, the museum's identity).

---

#### Cycle 22: Museo Nacional de Antropología (Mexico City, Mexico)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Orientation-only |
| **Public API** | No |
| **Data obtainable?** | Partially — Room organization by civilization is published. Specific exhibit data is limited online. |
| **Minimum data to unlock** | Create orientation profile: museum identity + section themes (Aztec, Maya, Olmec, etc.) without specific artifact claims |
| **What this tour provides** | How to navigate, what each hall covers, how to look at artifacts, museum history |
| **Elevation path** | Listed → Orientation-only → Partial (when curated data added) |
| **Effort** | Low (~2-3 hours for orientation data) |
| **Invariant impact** | None. No factual claims about specific artifacts. INV-3 respected via explicit disclosure. |

---

#### Cycle 23: Louvre Abu Dhabi (Abu Dhabi, UAE)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Orientation-only |
| **Public API** | No |
| **Data obtainable?** | Partially — Gallery themes are published. Specific exhibit data is limited. |
| **Minimum data to unlock** | Orientation profile: museum concept, architecture, gallery themes |
| **Elevation path** | Listed → Orientation-only |
| **Effort** | Low (~2-3 hours) |
| **Invariant impact** | None. |

---

#### Cycle 24: Museum of Islamic Art (Doha, Qatar)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Orientation-only |
| **Public API** | No |
| **Data obtainable?** | Partially — Major highlights documented. Gallery themes known. |
| **Minimum data to unlock** | Orientation profile + gallery theme map |
| **Elevation path** | Listed → Orientation-only |
| **Effort** | Low (~2-3 hours) |
| **Invariant impact** | None. Cultural sensitivity detection (INV-9) crucial here. |

---

#### Cycle 25: Grand Egyptian Museum (Giza, Egypt)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Orientation-only |
| **Public API** | No |
| **Data obtainable?** | Limited — museum opened recently. Collection details emerging. |
| **Minimum data to unlock** | Orientation profile: museum identity, gallery themes, navigation |
| **Elevation path** | Listed → Orientation-only |
| **Effort** | Low (~2-3 hours) |
| **Invariant impact** | None. |

---

#### Cycle 26: National Museum of Korea (Seoul, South Korea)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Orientation-only |
| **Public API** | The museum has a collection search in Korean. Limited English API. |
| **Data obtainable?** | Partially — Floor-by-floor guide published. Major highlights documented. |
| **Minimum data to unlock** | Orientation profile + floor themes. Full curation blocked by language barrier. |
| **Elevation path** | Listed → Orientation-only → Partial (with Korean-language data extraction) |
| **Effort** | Low for orientation (~2-3 hours). High for partial (language barrier). |
| **Invariant impact** | None. |

---

#### Cycle 27: Tokyo National Museum (Tokyo, Japan)

| Field | Value |
|-------|-------|
| **Current tier** | Listed (has profile) |
| **Target tier** | Orientation-only |
| **Public API** | Japanese-language collection database. No English API. |
| **Data obtainable?** | Partially — Building-by-building guide published. Key National Treasures documented in English. |
| **Minimum data to unlock** | Orientation profile + building themes (Honkan, Toyokan, Heiseikan, Hyokeikan) |
| **Elevation path** | Listed → Orientation-only → Partial (with bilingual data) |
| **Effort** | Low for orientation (~2-3 hours) |
| **Invariant impact** | None. |

---

### STRATEGY E: Non-Feasible Cases (Documented Exclusions)

---

#### Cycle 28: Apartheid Museum (Johannesburg, South Africa)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | EXCLUDED |
| **Reason** | This is a memorial/narrative museum. The experience is a guided emotional journey, not a collection walk. Exhibits are installations, not individually identifiable artworks. The system's object-anchored architecture (`whyThisStopMatters`, `whatToNotice`) is fundamentally mismatched. |
| **Could it ever be supported?** | Only with a purpose-built narrative-museum mode (not object-anchored). Out of scope for v1. |
| **Invariant impact** | Attempting to support this would require INV-3 (Refuse Rather Than Guess) to be violated or a new tour type to be created. |

---

#### Cycle 29: teamLab Borderless (Tokyo, Japan)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | EXCLUDED |
| **Reason** | Immersive digital art experience. No fixed exhibits. No collection to catalog. Rooms change dynamically. OCR scanning irrelevant. The entire product architecture assumes physical, identifiable artworks. |
| **Could it ever be supported?** | Only with a radically different tour mode. Not feasible within current architecture. |
| **Invariant impact** | Supporting this would require fabricating exhibit data (violates INV-3). |

---

#### Cycle 30: National Museum Lagos (Lagos, Nigeria)

| Field | Value |
|-------|-------|
| **Current tier** | Listed |
| **Target tier** | Orientation-only (at best) |
| **Reason** | Minimal web presence. No published collection catalog. No public API. Online information is sparse and often from travel blogs (INV-4 provenance violation if used). |
| **Could orientation work?** | Barely — museum identity and general themes can be established from official sources. But specific gallery/exhibit data is not safely obtainable. |
| **Elevation path** | Listed → Orientation-only (with heavy disclaimers). Cannot progress further without institutional partnership. |
| **Invariant impact** | None if orientation-only. Any exhibit-level claims would violate INV-4. |

---

## TIER PROGRESSION MAP SUMMARY

### Strategy A: API-Driven (6 museums → Full)

| # | Museum | Country | Current | Target | API | Effort |
|---|--------|---------|---------|--------|-----|--------|
| 1 | Rijksmuseum | Netherlands | Listed | Full | `data.rijksmuseum.nl` | 1 day |
| 2 | Cleveland Museum of Art | USA | Listed | Full | `openaccess-api.clevelandart.org` | 1 day |
| 3 | Metropolitan Museum | USA | Partial | Full | `metmuseum.github.io` | 1 day |
| 4 | Victoria and Albert Museum | UK | Listed | Full | `api.vam.ac.uk` | 1 day |
| 5 | Smithsonian | USA | Partial | Full | `api.si.edu` | 1 day |
| 6 | Harvard Art Museums | USA | Unknown | Full | `api.harvardartmuseums.org` | 1.5 days |

### Strategy B: Profile-to-Curated (12 museums → Partial)

| # | Museum | Country | Current | Target | Effort |
|---|--------|---------|---------|--------|--------|
| 7 | MoMA | USA | Listed | Partial | 4-6 hrs |
| 8 | British Museum | UK | Listed | Partial | 6-8 hrs |
| 9 | Museo del Prado | Spain | Listed | Partial | 6-8 hrs |
| 10 | Uffizi Gallery | Italy | Listed | Partial | 6-8 hrs |
| 11 | Tate Modern | UK | Listed | Partial | 6-8 hrs |
| 12 | National Gallery London | UK | Listed | Partial | 6-8 hrs |
| 13 | Van Gogh Museum | Netherlands | Listed | Partial | 4-6 hrs |
| 14 | Musée d'Orsay | France | Listed | Partial | 6-8 hrs |
| 15 | Hermitage Museum | Russia | Listed | Partial | 1-2 days |
| 16 | Vatican Museums | Italy | Listed | Partial | 6-8 hrs |
| 17 | Guggenheim Bilbao | Spain | Listed | Partial | 6-8 hrs |
| 18 | Getty Center | USA | Listed | Partial | 6-8 hrs |

### Strategy C: Open-Data New Museums (3 museums → Full)

| # | Museum | Country | Current | Target | API | Effort |
|---|--------|---------|---------|--------|-----|--------|
| 19 | National Gallery of Art DC | USA | Listed | Full | NGA open data | 1-1.5 days |
| 20 | Walters Art Museum | USA | Unknown | Full | `art.thewalters.org` | 1.5 days |
| 21 | Cooper Hewitt | USA | Unknown | Full | Smithsonian API | 1.5 days |

### Strategy D: Orientation-Only (6 museums)

| # | Museum | Country | Current | Target | Effort |
|---|--------|---------|---------|--------|--------|
| 22 | Museo Nacional de Antropología | Mexico | Listed | Orientation | 2-3 hrs |
| 23 | Louvre Abu Dhabi | UAE | Listed | Orientation | 2-3 hrs |
| 24 | Museum of Islamic Art | Qatar | Listed | Orientation | 2-3 hrs |
| 25 | Grand Egyptian Museum | Egypt | Listed | Orientation | 2-3 hrs |
| 26 | National Museum of Korea | South Korea | Listed | Orientation | 2-3 hrs |
| 27 | Tokyo National Museum | Japan | Listed | Orientation | 2-3 hrs |

### Strategy E: Non-Feasible Exclusions (3 museums)

| # | Museum | Country | Reason |
|---|--------|---------|--------|
| 28 | Apartheid Museum | South Africa | Memorial/narrative museum — architecture mismatch |
| 29 | teamLab Borderless | Japan | Immersive digital — no fixed exhibits |
| 30 | National Museum Lagos | Nigeria | Insufficient verifiable data |

---

## PROJECTED EXPANSION IMPACT

| Metric | Before | After (all strategies) |
|--------|--------|----------------------|
| **Museums with Full tour** | 1 (AIC) | 10 |
| **Museums with Partial tour** | 4 | 16 |
| **Museums with Orientation tour** | 0 | 6 |
| **Total tour-capable museums** | **4** | **32** |
| **Listed (refusal)** | 90+ | ~60 |
| **Documented exclusions** | 0 | 3 |

### Expansion by effort

| Strategy | Museums | Total Effort | Impact |
|----------|---------|-------------|--------|
| A: API providers | 9 (6 new Full + 3 Open Data) | ~10 dev days | Highest — museum-verified data, auto-updating |
| B: Manual curation | 12 Partial | ~10 curation days | High — covers world's most visited museums |
| D: Orientation | 6 | ~2 curation days | Moderate — stops refusal, provides value |
| **Total** | **27 new museums** | **~22 working days** | 8x tour-capable increase |

---

## FEASIBLE EXPANSION STRATEGIES

### Priority 1: API Provider Build-Out (Highest ROI)

**Recommendation:** Build 5 additional API providers modeled on `aic-provider.ts`:

1. `met-provider.ts` — Immediate, largest collection, already has curated data
2. `rijksmuseum-provider.ts` — Excellent API, massive collection
3. `cleveland-provider.ts` — Best-documented API, CC0
4. `vam-provider.ts` — 1M+ objects, UK market
5. `nga-provider.ts` — National Gallery of Art, CC0

**Why this first:** API data is `museum-verified` provenance (highest tier). Auto-updates. No ongoing curation cost. Each provider unlocks hundreds of potential tour stops.

### Priority 2: Curate Top 6 Tourist Museums

**Recommendation:** Manual curation for the most-visited museums without APIs:

1. British Museum — 5.8M visitors/year
2. Vatican Museums — 6.9M visitors/year
3. Musée d'Orsay — 3.7M visitors/year
4. Museo del Prado — 3.3M visitors/year
5. Uffizi Gallery — 2.2M visitors/year
6. National Gallery London — 5.7M visitors/year

**Why this second:** These are the museums visitors are most likely to search for. Refusing a tour for the Louvre (already done), British Museum, or Vatican is a poor first impression.

### Priority 3: Orientation-Only Framework

**Recommendation:** Implement a lightweight `OrientationTour` type that:
- Requires only museum identity + gallery themes (no exhibit data)
- Uses observation-based narration ("As you walk through this hall...")
- Explicitly discloses: "I don't have detailed exhibit data for this museum yet"
- Provides genuine value: navigation, how to look, what each section covers

**Why this third:** Unlocks 6+ museums with ~2 hours of work each. Converts a hard refusal into a useful experience. Does not violate INV-3 because the visitor is explicitly told what the system knows and doesn't know.

---

## HARD FAIL ASSESSMENT

**Hard Fail:** "Any proposal that weakens an invariant."

**Result:** All 30 cycles were analyzed. Every elevation strategy preserves all 10 invariants:
- API-driven museums get `museum-verified` provenance (INV-4 satisfied)
- Curated museums get `curated-verified` provenance with disclaimers (INV-4 satisfied)
- Orientation tours make no exhibit-level claims (INV-3 satisfied)
- Non-feasible museums are excluded, not forced (INV-3 satisfied)
- No threshold was lowered, no provenance rule relaxed

**Verdict:** No hard fails. 27 of 30 museums have feasible elevation paths. 3 are documented exclusions.
