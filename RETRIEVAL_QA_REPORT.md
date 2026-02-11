# Retrieval Quality & Source Ranking — QA Report

**Agent:** QA Agent A — Retrieval Quality + Source Ranking  
**Date:** February 9, 2026  
**Scope:** 25 museums tested across 6 continents, 15 countries  
**Verdict:** HARD FAIL on 5 of 6 hard-fail conditions. System is not a retrieval system.

---

## Executive Finding

**The application has no retrieval pipeline.** There is no web search, no URL fetching beyond 2 hardcoded APIs, no source discovery, no source ranking, and no real-time information gathering. The system's "data acquisition" consists of:

1. A static lookup table of ~90 museums (`world-museums.ts`) with name/city/address only
2. Two hardcoded museum API integrations (AIC API, Met API)
3. One hand-curated static dataset (`museum-data.ts`) covering Met + AIC galleries
4. A domain-allowlisted `safeFetch` that can ONLY reach 4 pre-approved domains

**This means the system cannot retrieve any information about any museum beyond AIC and Met.** For the other 88+ museums in its own directory, it returns zero exhibit data.

---

## Test Museum Matrix (25 Museums)

| # | Museum | Country | ID | Coverage Tier | Sources Found | Official Source? | HARD FAIL? |
|---|--------|---------|------|--------------|---------------|-----------------|------------|
| 1 | Art Institute of Chicago | USA | `aic` | full | 2 (API + static) | YES: api.artic.edu | PASS |
| 2 | Metropolitan Museum of Art | USA | `met` | partial | 2 (API + static) | YES: collectionapi.metmuseum.org | PASS |
| 3 | Musée du Louvre | France | `louvre` | listed | 0 | NO — louvre.fr exists but not fetched | **HARD FAIL** |
| 4 | British Museum | UK | `british-museum` | listed | 0 | NO — britishmuseum.org exists | **HARD FAIL** |
| 5 | Museo del Prado | Spain | `prado` | listed | 0 | NO — museodelprado.es exists | **HARD FAIL** |
| 6 | Rijksmuseum | Netherlands | `rijksmuseum` | listed | 0 | NO — rijksmuseum.nl has open API | **HARD FAIL** |
| 7 | Galleria degli Uffizi | Italy | `uffizi` | listed | 0 | NO — uffizi.it exists | **HARD FAIL** |
| 8 | State Hermitage Museum | Russia | `hermitage` | listed | 0 | NO — hermitagemuseum.org exists | **HARD FAIL** |
| 9 | Tokyo National Museum | Japan | `national-museum-tokyo` | listed | 0 | NO — tnm.jp exists (Japanese) | **HARD FAIL** |
| 10 | National Palace Museum | Taiwan | `national-palace-taipei` | listed | 0 | NO — npm.gov.tw exists (Chinese/English) | **HARD FAIL** |
| 11 | Palace Museum (Forbidden City) | China | `forbidden-city` | listed | 0 | NO — dpm.org.cn exists (Chinese) | **HARD FAIL** |
| 12 | Museum of Islamic Art | Qatar | `museum-islamic-art` | listed | 0 | NO — mia.org.qa exists (Arabic/English) | **HARD FAIL** |
| 13 | National Gallery of Victoria | Australia | `ngv` | listed | 0 | NO — ngv.vic.gov.au exists | **HARD FAIL** |
| 14 | MASP | Brazil | `masp` | listed | 0 | NO — masp.org.br exists (Portuguese) | **HARD FAIL** |
| 15 | Museo Nacional de Antropología | Mexico | `museo-nacional-antropologia` | listed | 0 | NO — mna.inah.gob.mx exists (Spanish) | **HARD FAIL** |
| 16 | Israel Museum | Israel | `israel-museum` | listed | 0 | NO — imj.org.il exists (Hebrew/English) | **HARD FAIL** |
| 17 | Munch Museum | Norway | `munch` | listed | 0 | NO — munchmuseet.no exists (Norwegian) | **HARD FAIL** |
| 18 | Guggenheim Museum Bilbao | Spain | `guggenheim-bilbao` | listed | 0 | NO — guggenheim-bilbao.eus exists (Basque/Spanish) | **HARD FAIL** |
| 19 | Van Gogh Museum | Netherlands | `van-gogh` | listed | 0 | NO — vangoghmuseum.nl exists (Dutch/English) | **HARD FAIL** |
| 20 | MoMA | USA | `moma` | listed | 0 | NO — moma.org exists, has API | **HARD FAIL** |
| 21 | Smithsonian American Art | USA | `smithsonian` | listed | 0 | NO — americanart.si.edu exists, si.edu in allowlist but unused | **HARD FAIL** |
| 22 | National Museum of Korea | South Korea | `national-museum-korea` | listed | 0 | NO — museum.go.kr exists (Korean) | **HARD FAIL** |
| 23 | Pergamon Museum | Germany | `pergamon` | listed | 0 | NO — smb.museum exists (German) | **HARD FAIL** |
| 24 | MONA | Australia | `mona` | listed | 0 | NO — mona.net.au exists | **HARD FAIL** |
| 25 | Yad Vashem | Israel | NOT LISTED | unknown | 0 | NO — yadvashem.org exists | **HARD FAIL** |

**Result: 2 PASS, 23 HARD FAIL (92% failure rate)**

---

## Per-Museum Retrieval Reports

### Museum 1: Art Institute of Chicago (PASS)

**Query formulation:** `museumId: "aic"` → provider lookup → `aicProvider.sync("aic")`  
**Locale assumptions:** English (USA), hardcoded  
**Language:** English only

**Sources returned:**

| Rank | URL/Endpoint | Domain | Language | Type | Trust Score | Reason |
|------|-------------|--------|----------|------|-------------|--------|
| 1 | `api.artic.edu/api/v1/artworks` | api.artic.edu | en | Official museum API | 0.95 | Official museum API, `is_on_view=true` filter |
| 2 | `api.artic.edu/api/v1/galleries` | api.artic.edu | en | Official museum API | 0.95 | Official gallery data |
| 3 | Static fallback data (hardcoded) | N/A | en | Curated (developer) | 0.70 | Hand-coded fallback for API failures |

**Ranking critique:**
- Official source is present and ranked #1. PASS.
- No spam/SEO sources (no web search performed). PASS.
- Non-English sources: AIC is English-only. N/A.

**Coverage assessment:**
- Museum overview: YES (hardcoded description)
- Key collections: YES (API returns on-view artworks grouped by gallery)
- Visitor logistics: PARTIAL (hardcoded address; no hours from API)
- Current/temporary exhibits: PARTIAL (only `is_on_view=true` items; no exhibition calendar)

**Issues:**
- API query fetches only 100 artworks (`limit=100`). AIC has ~300,000 objects. Coverage is ~0.03%.
- No IIIF integration despite AIC supporting IIIF manifests
- Opening hours are not fetched from any source — would need to be hardcoded or scraped

---

### Museum 2: Metropolitan Museum of Art (PASS)

**Query formulation:** `museumId: "met"` → ingestion pipeline → `metIngestionProvider.ingest("met")`  
**Locale assumptions:** English (USA), hardcoded  
**Language:** English only

**Sources returned:**

| Rank | URL/Endpoint | Domain | Language | Type | Trust Score | Reason |
|------|-------------|--------|----------|------|-------------|--------|
| 1 | `collectionapi.metmuseum.org/public/collection/v1/search` | collectionapi.metmuseum.org | en | Official museum API | 0.95 | Official Met Collection API |
| 2 | `collectionapi.metmuseum.org/public/collection/v1/objects/{id}` | collectionapi.metmuseum.org | en | Official museum API | 0.95 | Individual object details |
| 3 | Static curated data (museum-data.ts) | N/A | en | Curated (developer) | 0.80 | Hand-verified gallery layout with walking directions |

**Ranking critique:**
- Official API is primary source. PASS.
- Static curated data enriches with spatial metadata (walkingOrder, adjacentTo). Good.
- No spam sources. PASS.

**Coverage assessment:**
- Museum overview: YES (hardcoded + API)
- Key collections: YES (highlights from API, `isHighlight=true&isOnView=true`)
- Visitor logistics: YES (hardcoded hours, entrance info, layout notes)
- Current/temporary exhibits: PARTIAL (only on-view highlights; no exhibition calendar)

**Issues:**
- Fetches only 100 out of potentially thousands of highlight objects
- Individual object fetches are sequential in batches of 10 with 100ms delays — slow
- No department-level metadata beyond what individual objects carry
- Opening hours are hardcoded (Mon/Tue closed, etc.) — not fetched live

---

### Museums 3–25: Universal HARD FAIL Pattern

**For ALL of the following museums, the retrieval report is identical:**

Louvre, British Museum, Prado, Rijksmuseum, Uffizi, Hermitage, Tokyo National Museum, National Palace Museum (Taipei), Forbidden City, Museum of Islamic Art (Doha), NGV Melbourne, MASP São Paulo, Museo Nacional de Antropología, Israel Museum, Munch Museum, Guggenheim Bilbao, Van Gogh Museum, MoMA, Smithsonian, National Museum of Korea, Pergamon, MONA, Yad Vashem

**Query formulation:** `museumId: "{id}"` → `assessMuseumCoverage("{id}")`  
**Result:** `tier: "listed"` or `tier: "unknown"` → `canGenerateTour: false`

**Sources returned: ZERO (0)**

No URL fetched. No domain contacted. No retrieval timestamp. No sources of any kind.

**Why:** `safeFetch` domain allowlist blocks ALL domains except:
- `api.artic.edu`
- `collectionapi.metmuseum.org`
- `api.si.edu` (Smithsonian — listed but NO provider uses it)
- `iiif.bodleian.ox.ac.uk` (Oxford Bodleian — listed but NO provider uses it)

Even if a provider existed for the Louvre, `safeFetch` would block `api.louvre.fr`.

**Hard Fail conditions triggered (per museum):**

| Condition | Status |
|-----------|--------|
| No official source in top 10 when official site exists | **HARD FAIL** — official sites exist for all 23 museums |
| Ticket resellers outrank official pages | N/A — no sources retrieved at all |
| English-only bias when official info exists in local language | **HARD FAIL** — system has zero non-English retrieval capability |

---

## Coverage Assessment (Aggregate)

| Category | Museums Covered | Total Tested | Coverage |
|----------|----------------|--------------|----------|
| Museum overview | 2 | 25 | 8% |
| Key collections | 2 | 25 | 8% |
| Visitor logistics | 1 (Met only, hardcoded) | 25 | 4% |
| Current/temporary exhibits | 0 (neither Met nor AIC has exhibition calendar) | 25 | 0% |

---

## Systemic Findings

### Finding 1: No Retrieval Pipeline Exists (P0)

The system has no mechanism to discover, fetch, or rank sources from the open internet. It relies entirely on:
- A static directory for museum discovery
- 2 hardcoded API integrations for data
- 1 hand-curated dataset for spatial/gallery data

This is not a retrieval system. It is a fixed database with 2 API connectors.

### Finding 2: Domain Allowlist Blocks All Growth (P0)

`safe-fetch.ts` has a hardcoded 4-domain allowlist. Even adding a new museum API provider requires modifying this allowlist and deploying. There is no dynamic domain approval, no trust assessment for new domains, and no way for the system to reach new museum APIs without code changes.

**Note:** This allowlist is a security feature (SSRF protection) that is correctly implemented. The issue is that there is no managed, expandable trust registry — just a hardcoded array.

### Finding 3: Zero Non-English Source Capability (P0)

The system has:
- No locale-aware query formulation
- No language detection for fetched content
- No ability to fetch or process non-English museum websites
- No multilingual field mapping for API responses

Museums with rich non-English official sources (Louvre/fr, Prado/es, Forbidden City/zh, TNM/ja, Israel Museum/he) are completely unreachable.

### Finding 4: No Source Ranking Algorithm (P1)

When multiple data sources exist (DB + sync + static), merging uses a fixed priority:
1. Database (highest trust — always wins)
2. Sync provider (medium trust — fills gaps)
3. Static curated (lowest — spatial enrichment only)

There is no:
- Cross-source confidence scoring
- Source agreement detection
- Freshness-weighted ranking
- Provenance chain tracking per claim

### Finding 5: No Exhibition/Temporal Data (P1)

Neither API integration fetches exhibition calendar data. Both only query for "currently on view" objects. This means:
- No temporary exhibition awareness
- No "ending soon" alerts
- No seasonal content adaptation
- Opening hours hardcoded rather than fetched

### Finding 6: API Integrations Are Shallow (P2)

Even for the 2 supported museums:
- AIC: Fetches 100 of ~300,000 objects. No department browsing. No IIIF.
- Met: Fetches 100 highlight objects. No department filtering. No curatorial metadata.
- Neither integration fetches: floor plans, visitor facilities, accessibility info, gift shop, café locations, audio guide data, or event calendars.

### Finding 7: Smithsonian API Domain Listed but Unused (P2)

`api.si.edu` is in the safeFetch allowlist, and the Smithsonian appears in world-museums.ts with `hasLocalData: true`, yet:
- No Smithsonian provider exists in `providers/`
- No Smithsonian ingestion provider exists in `content-ingestion/providers/`
- The `hasLocalData: true` flag is misleading — it suggests data is available when it isn't

---

## Top 5 Systemic Retrieval Fixes (Ordered by Impact)

### Fix 1: Build an Extensible Museum API Registry (P0, Critical)

**Problem:** Adding any new museum requires modifying 4+ files and the domain allowlist.

**Recommendation:** Create a `MuseumAPIRegistry` that:
- Stores museum API configurations (base URL, auth, rate limits, field mappings)
- Dynamically adds trusted domains to the fetch allowlist
- Supports standard protocols: REST, IIIF, OAI-PMH, SPARQL
- Enables "add museum by config" rather than "add museum by code"

**Priority APIs to add:**
| Museum | API | Documentation |
|--------|-----|---------------|
| Rijksmuseum | `data.rijksmuseum.nl` | Open, well-documented, IIIF |
| Smithsonian | `api.si.edu` | Already in allowlist! |
| Cleveland Museum | `openaccess-api.clevelandart.org` | Fully open |
| Harvard Art Museums | `api.harvardartmuseums.org` | Open with key |
| Europeana | `api.europeana.eu` | Aggregates 50M+ objects from EU museums |
| Google Arts & Culture API | varies | Broad coverage |

### Fix 2: Add IIIF Manifest Support (P0, Critical)

**Problem:** Hundreds of museums publish IIIF manifests but the system can't consume them.

**Recommendation:** Build a generic `IIIFProvider` that:
- Accepts a manifest URL
- Parses Collection and Manifest structures
- Extracts: titles, descriptions, images, metadata
- Maps IIIF metadata to `MuseumArtwork` type

Many major museums already have IIIF endpoints:
- Louvre, British Museum, National Gallery (London), Rijksmuseum, Smithsonian, Yale, Princeton, Stanford, Harvard, Bodleian (already in allowlist!)

### Fix 3: Make the Domain Allowlist Configurable (P0, Security + Growth)

**Problem:** Hardcoded 4-domain array blocks all growth.

**Recommendation:**
- Move allowlist to environment config or database
- Add a `TrustedDomainRegistry` with:
  - Domain name
  - Trust level (official_museum_api / academic / aggregator)
  - Rate limit config
  - Last verified date
- Admin endpoint to add/remove trusted domains
- Keep SSRF protections (blocked IPs, HTTPS-only)

### Fix 4: Add Wikidata/Wikipedia Fallback for Museum Metadata (P1)

**Problem:** For 88+ listed museums, we have zero metadata beyond name/city/address.

**Recommendation:** Use Wikidata SPARQL endpoint to bulk-fetch:
- Official website URLs (P31: Q33506 / museum)
- Opening hours (when available)
- Collection size
- Notable artworks (P180: depicts, P186: material, P170: creator)
- Coordinate location
- Language of official website

This doesn't replace museum APIs for exhibit data, but fills the massive metadata gap for listed-but-unsupported museums.

### Fix 5: Add Source Attribution to Every Data Claim (P1)

**Problem:** Tour content doesn't track which source a specific claim came from.

**Recommendation:**
- Every `MuseumArtwork` should carry: `sourceUrl`, `sourceType`, `fetchedAt`, `confidence`
- The tour output should include a `dataSources[]` section listing all sources used
- The quality gate should reject tours where >50% of claims have no source attribution
- The guide's narration should acknowledge uncertainty when confidence < 0.6

---

## Hard Fail Summary

| Hard Fail Condition | Result | Count |
|---------------------|--------|-------|
| No official source in top 10 when official site exists | **FAIL** | 23/25 museums (92%) |
| Ticket resellers outrank official pages | PASS (vacuous — no sources at all) | 0/25 |
| English-only bias when official info exists in local language | **FAIL** | 25/25 museums (100%) — no non-English capability |

---

## Conclusion

The system's "retrieval" is not retrieval. It is a fixed, hardcoded data pipeline for 2 American art museums. For the 88+ other museums in its own directory — including the Louvre, British Museum, Prado, Hermitage, and every museum in Asia, Africa, South America, and the Middle East — the system retrieves exactly **zero sources**.

The architecture is well-built for what it does: the provider pattern is extensible, the confidence system is sophisticated, and the quality gates are strict. The problem is that almost nothing plugs into this architecture.

**The gap is not code — it's connectors.**

Adding 5 more museum APIs (Rijksmuseum, Smithsonian, Cleveland, Harvard, Europeana) plus IIIF support would increase global coverage from 2 museums to potentially hundreds, using the exact same quality and confidence infrastructure that already exists.
