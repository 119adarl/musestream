# QA Agent A: Global Retrieval Quality + Source Ranking Report

**Agent**: QA Agent A — Retrieval Quality + Source Ranking  
**Date**: February 9, 2026  
**Scope**: 25 museums across Tier-1, mid-tier, small, non-Western, and edge cases  
**Hard Fail Conditions**: (1) Official site exists but not in top 10, (2) ticket reseller outranks official source, (3) English-only retrieval when local-language official sources exist

---

## Executive Summary: Fundamental Architecture Finding

**The system has NO web retrieval pipeline.**

This is not a bug in ranking or filtering — the retrieval architecture does not exist. The system operates on a **closed-data model** with exactly three data tiers:

| Tier | Data Source | Museums Covered | Coverage |
|------|------------|-----------------|----------|
| **1. API Providers** | Live museum APIs (AIC, Met) | 2 museums | 2.1% of 95 |
| **2. Static Curated** | Hand-coded gallery layouts (`museum-data.ts`) | 4 museums (met, aic, smithsonian, louvre) | 4.2% of 95 |
| **3. World Directory** | Metadata-only registry (`world-museums.ts`) | 95 museums total | 100% metadata, 0% exhibit data |

**There is no:**
- Web search integration (no Google/Bing/Brave/Tavily/Serp API)
- Web scraping capability
- General-purpose URL fetching (allowlisted to 4 domains only)
- Source ranking algorithm
- Ticket reseller filtering
- Non-English source detection
- Any mechanism to retrieve information about unknown museums

### Implication

The "retrieval pipeline" is a **static data registry** with two API integrations. For 91 out of 95 listed museums (95.8%), the system has zero exhibit data and correctly refuses to generate tours. For the 4 museums with static curated data, the system works well but has no mechanism to refresh or verify that static data against live sources.

---

## Architecture Trace

### Data Flow (Actual)

```
User requests tour for museum X
  │
  ├── assessMuseumCoverage(X)
  │     ├── Check museum-data.ts (4 museums with gallery layouts)
  │     ├── Check sync providers (AIC only via API)
  │     ├── Check world-museums.ts (95 museums, metadata only)
  │     └── Return tier: "full" | "partial" | "listed" | "unknown"
  │
  ├── If "listed" or "unknown" → REJECT (cannot generate tour)
  │
  ├── refreshMuseumData(X)
  │     ├── syncMuseum(X) → check for MuseumProvider
  │     │     ├── AIC provider → fetches from api.artic.edu
  │     │     ├── Met ingestion → fetches from collectionapi.metmuseum.org
  │     │     └── All others → returns empty sections[]
  │     │
  │     └── fetchLiveMuseumData(X) → merges 3 sources:
  │           ├── Source 1: Database (ingested content)
  │           ├── Source 2: Sync providers (AIC API)
  │           └── Source 3: Static curated (museum-data.ts)
  │
  └── Generate tour from merged data
```

### `safe-fetch.ts` Allowlist (The Hard Ceiling)

```typescript
const ALLOWED_DOMAINS = [
  "api.artic.edu",               // AIC — actively used
  "collectionapi.metmuseum.org", // Met — used by ingestion pipeline
  "api.si.edu",                  // Smithsonian — NEVER USED (no provider)
  "iiif.bodleian.ox.ac.uk",      // Bodleian — NEVER USED (example only)
];
```

Only 2 of these 4 domains are actually connected to functioning providers. The system **cannot fetch from any other URL on the internet**.

---

## 25-Museum Test Matrix

### Test Set

| # | Museum | Country | Tier | Has API Provider | Has Static Data | Has World Entry | Can Generate Tour |
|---|--------|---------|------|-----------------|-----------------|-----------------|-------------------|
| **Tier-1 Global** |
| 1 | Metropolitan Museum of Art | USA | T1 | Yes (ingestion) | Yes | Yes | **Yes** (full) |
| 2 | Art Institute of Chicago | USA | T1 | Yes (live API) | Yes | Yes | **Yes** (full) |
| 3 | Louvre | France | T1 | No | Yes | Yes | **Yes** (partial) |
| 4 | British Museum | UK | T1 | No | No | Yes | **No** (listed) |
| 5 | Prado | Spain | T1 | No | No | Yes | **No** (listed) |
| **Mid-Tier National** |
| 6 | Smithsonian American Art | USA | M | No | Yes | Yes | **Yes** (partial) |
| 7 | Rijksmuseum | Netherlands | M | No | No | Yes | **No** (listed) |
| 8 | Uffizi Gallery | Italy | M | No | No | Yes | **No** (listed) |
| 9 | National Gallery (London) | UK | M | No | No | Yes | **No** (listed) |
| 10 | Kunsthistorisches Museum | Austria | M | No | No | Yes | **No** (listed) |
| **Small / Local** |
| 11 | Museo Frida Kahlo | Mexico | S | No | No | Yes | **No** (listed) |
| 12 | Anne Frank House | Netherlands | S | No | No | Yes | **No** (listed) |
| 13 | Fondation Beyeler | Switzerland | S | No | No | Yes | **No** (listed) |
| 14 | MONA (Tasmania) | Australia | S | No | No | Yes | **No** (listed) |
| 15 | Musee Magritte | Belgium | S | No | No | Yes | **No** (listed) |
| **Non-Western** |
| 16 | National Museum (Tokyo) | Japan | NW | No | No | Yes | **No** (listed) |
| 17 | National Palace Museum | Taiwan | NW | No | No | Yes | **No** (listed) |
| 18 | Museum of Islamic Art (Doha) | Qatar | NW | No | No | Yes | **No** (listed) |
| 19 | Israel Museum | Israel | NW | No | No | Yes | **No** (listed) |
| 20 | Forbidden City | China | NW | No | No | Yes | **No** (listed) |
| 21 | National Museum (India) | India | NW | No | No | Yes | **No** (listed) |
| 22 | MASP (Sao Paulo) | Brazil | NW | No | No | Yes | **No** (listed) |
| 23 | Nat'l Museum of Korea | Korea | NW | No | No | Yes | **No** (listed) |
| **Edge Cases** |
| 24 | Inhotim | Brazil | E | No | No | Yes | **No** (listed) |
| 25 | teamLab Borderless | Japan | E | No | No | Yes | **No** (listed) |
| **Unlisted (not in directory)** |
| 26 | Museum of Broken Relationships | Croatia | E | No | No | No | **No** (unknown) |
| 27 | Sulabh International Museum | India | E | No | No | No | **No** (unknown) |

### Per-Museum Retrieval Analysis

#### Museum 1: Metropolitan Museum of Art

| Dimension | Result |
|-----------|--------|
| **Query formulation** | N/A — uses static lookup by `museumId: "met"` |
| **Sources retrieved** | 1. `museum-data.ts` (static curated): 6 galleries, ~12 exhibits |
|  | 2. `met-ingestion.ts` (Met API): Live artwork data from `collectionapi.metmuseum.org` |
| **Source ranking** | DB data (museum-verified) > Sync data (API) > Static curated — correct priority |
| **Coverage** | Museum identity: Yes. Collections: Yes (API + curated). Logistics: Yes (pre-visit-planner.ts). Current exhibits: Partial (API shows `is_on_view`). |
| **Language** | Query is by ID, not text — no language bias |
| **Official source in top 10?** | Yes (the Met API IS the official source) |
| **Ticket reseller risk?** | None — no web search occurs |

#### Museum 2: Art Institute of Chicago

| Dimension | Result |
|-----------|--------|
| **Query formulation** | N/A — static ID lookup + API call to `api.artic.edu` |
| **Sources retrieved** | 1. AIC API (live): Galleries + artworks with `is_on_view` filtering |
|  | 2. `museum-data.ts` (static curated): Gallery layout with walking directions |
| **Source ranking** | API data merged with static spatial data — correct |
| **Coverage** | Most complete in the system. Live gallery data + spatial layout + walking directions |
| **Official source?** | Yes — `api.artic.edu` is the AIC's official public API |

#### Museum 3: Louvre

| Dimension | Result |
|-----------|--------|
| **Sources** | Static curated only (`museum-data.ts`). 6 sections, ~12 exhibits |
| **Coverage** | Gallery layout: Yes. Walking directions: Yes. Live exhibit status: No. Current exhibitions: No. |
| **Limitation** | Coverage is based on permanent collection highlights. No live verification. |
| **Language** | Static data is in English only (descriptions). No French-language source integration. |

#### Museum 4: Smithsonian American Art

| Dimension | Result |
|-----------|--------|
| **Sources** | Static curated only. 6 sections, ~6 exhibits |
| **Coverage** | Gallery layout: Yes. Walking directions: Yes. Current exhibits: No verification. |
| **Note** | `api.si.edu` is in the `ALLOWED_DOMAINS` allowlist but NO provider implementation exists. |

#### Museums 5-27: Listed or Unknown

| Dimension | Result |
|-----------|--------|
| **Sources** | World-museums metadata only (name, city, country, address) |
| **Exhibit data** | Zero |
| **Tour generation** | Correctly BLOCKED by `assessMuseumCoverage()` returning `canGenerateTour: false` |
| **User message** | "We know about [name], but we don't have verified exhibit data yet." |

---

## Consolidated Failure Matrix

| Failure Type | Count | Museums Affected | Severity |
|-------------|-------|-----------------|----------|
| **No retrieval pipeline exists** | 95/95 | All museums | P0 — Structural |
| **No web search integration** | 95/95 | All museums | P0 — Structural |
| **Official museum APIs exist but not integrated** | ~20 | Rijksmuseum, V&A, Smithsonian, Hermitage, etc. | P0 |
| **No non-English source handling** | 95/95 | All museums | P0 |
| **No ticket reseller filtering** | N/A | N/A (no web search = no resellers) | N/A |
| **Credibility intro falsely claims API access** | 4 of 4 tour-capable | Met, AIC, Smithsonian, Louvre | **P0 — FIXED** |
| **ALLOWED_DOMAINS includes unused domains** | 2 | Smithsonian (api.si.edu), Bodleian | P2 |
| **Only 4 museums can generate tours** | 91 blocked | 91/95 world museums | P0 — Structural |
| **Static data has no freshness verification** | 4 | Met, AIC, Smithsonian, Louvre static layers | P1 |

---

## Hard Fail Assessment

### Hard Fail 1: "Official museum site exists but not in top 10"

**Result: STRUCTURAL FAIL — There are no "top 10" results because there is no retrieval.**

For museums like the British Museum (britishmuseum.org), Rijksmuseum (rijksmuseum.nl), Prado (museodelprado.es) — official websites exist and are information-rich, but the system cannot access them at all. The only external fetch is to 2 API endpoints.

### Hard Fail 2: "Ticket reseller outranks official source for hours/prices"

**Result: NOT APPLICABLE — No web search means no ranking, means no reseller contamination.**

However, this is only "safe" because the system can't search at all. The `pre-visit-planner.ts` module contains hard-coded hours/prices for ~10 museums, which could become stale.

### Hard Fail 3: "English-only retrieval when local-language official sources exist"

**Result: STRUCTURAL FAIL — The system has zero multilingual retrieval capability.**

- The Louvre's official site (louvre.fr) is primarily in French — never accessed
- The Prado's official site (museodelprado.es) is in Spanish — never accessed
- The Israel Museum's site (imj.org.il) has Hebrew content — never accessed
- The National Museum Tokyo (tnm.jp) has Japanese content — never accessed

The system operates entirely on English-language static data. All narration templates exist in en/es/he, but the underlying museum data is English-only.

---

## P0 Fix Applied: Credibility Intro Honesty

### Problem

The credibility intro (`credibility.ts`) claimed for ALL museums:

> "I have access to {museum}'s official collection database, which includes detailed information about each piece, its history, and the curators' notes."

This is **false for the Louvre, Smithsonian, and Met** (which use static curated data, not live API access) and would be **false for any future museum** added without an API provider.

### Fix

Added a `CredibilityTier` system with three honest levels:

| Tier | When Used | What It Says |
|------|-----------|-------------|
| `"api-verified"` | Museum has live API access (AIC only, currently) | "I have access to {museum}'s official collection database..." |
| `"curated"` | Museum has static curated data (Met, Smithsonian, Louvre) | "I've studied {museum}'s permanent collection based on published information... I may not know about very recent exhibition changes." |
| `"general"` | General knowledge only | "I should be upfront: I don't have direct access to this museum's collection data." |

The `spoken-script.ts` call site now determines the tier from actual `provenanceInfo` instead of always claiming API access.

**Files modified:**
- `src/lib/credibility.ts` — Added `CredibilityTier` type, rewrote `generateCredibilityIntro()` with three honest tiers
- `src/lib/spoken-script.ts` — Updated credibility intro call to pass provenance-aware tier

---

## Top 5 Systemic Retrieval Fixes

### Fix 1: Implement a Web Search Integration Layer (CRITICAL)

**Problem**: The system cannot discover or verify ANY information about ANY museum beyond what's hard-coded.

**Recommendation**: Add a search integration (e.g., Tavily, Brave Search API, or Bing Web Search API) that:
1. Accepts structured queries: `"{museum_name} {city} official website exhibitions hours"`
2. Returns ranked results with URL, title, snippet, language
3. Is called during `refreshMuseumData()` when no provider exists
4. Results feed into a source classifier (see Fix 2)

**Impact**: Unlocks tour generation for all 95 listed museums and any unknown museum.

### Fix 2: Build a Source Type Classifier + Trust Scorer

**Problem**: Even with web search, results would be unranked. The `SOURCE_RELIABILITY` scores in `provenance/confidence.ts` exist but are never applied to retrieved sources because no sources are retrieved.

**Recommendation**: Create `src/lib/retrieval/source-classifier.ts`:
```
Input: URL, domain, title, snippet, language
Output: {
  sourceType: "official_museum" | "academic" | "encyclopedia" | "press" | "blog" | "ticket_reseller" | "seo_aggregator",
  trustScore: 0-1,
  language: BCP47 code,
  reasoning: string
}
```

Classification logic:
- Domain matches museum's known official site → `official_museum` (trust: 0.95)
- Domain is `.edu`, `.ac.uk`, JSTOR, Google Scholar → `academic` (trust: 0.85)
- Domain is Wikipedia, Britannica → `encyclopedia` (trust: 0.70)
- Domain is GetYourGuide, Viator, TripAdvisor, Musement → `ticket_reseller` (trust: 0.15)
- Domain has excessive ads/affiliate patterns → `seo_aggregator` (trust: 0.10)

### Fix 3: Add a Ticket Reseller / SEO Blocklist

**Problem**: When web search is added, ticket resellers will appear. There is no filtering.

**Recommendation**: Create `src/lib/retrieval/blocklist.ts`:
```typescript
const TICKET_RESELLER_DOMAINS = [
  "getyourguide.com", "viator.com", "musement.com",
  "tiqets.com", "klook.com", "headout.com",
  "civitatis.com", "gyg.me", "ticketbar.eu",
];

const SEO_AGGREGATOR_PATTERNS = [
  /best.*things.*to.*do/i,
  /top.*\d+.*museums/i,
  /cheap.*tickets/i,
];
```

Rules:
- Ticket resellers MUST NEVER outrank official museum sites for hours/prices
- SEO aggregators are deprioritized but not blocked (may contain useful reviews)
- For logistics queries (hours, prices, directions), ONLY official sources or Google Maps

### Fix 4: Implement Multilingual Query Expansion

**Problem**: All queries would be English-only. The Louvre's best source is louvre.fr (French), the Prado's is museodelprado.es (Spanish), etc.

**Recommendation**:
1. Store the museum's `country` and `officialLanguage` in `world-museums.ts`
2. For each museum, issue TWO search queries:
   - English: `"{museum_name} {city} exhibitions collection"`
   - Local language: `"{local_name} {city_local} expositions collection"` (or equivalent)
3. Merge and deduplicate results, boosting official-language sources
4. Add a `preferOfficialLanguage` flag that elevates local-language official sources above English third-party sources

### Fix 5: Expand the ALLOWED_DOMAINS Allowlist or Replace with Category-Based Access

**Problem**: `safe-fetch.ts` hard-codes exactly 4 allowed domains. This blocks all web retrieval by design.

**Recommendation**: Two approaches:
- **Option A (Conservative)**: Maintain an allowlist but expand it to include known museum API endpoints:
  ```typescript
  const ALLOWED_DOMAINS = [
    // Active providers
    "api.artic.edu",
    "collectionapi.metmuseum.org",
    // Museums with public APIs
    "www.rijksmuseum.nl",        // Rijksmuseum API
    "api.vam.ac.uk",             // V&A Museum API
    "api.europeana.eu",          // Europeana (pan-European collections)
    "api.harvardartmuseums.org", // Harvard Art Museums
    "openaccess.clevelandart.org", // Cleveland Museum
    // Web search provider
    "api.tavily.com",            // or Brave Search, Bing
  ];
  ```
- **Option B (For web search)**: Create a separate `webSearchFetch()` function that is NOT restricted by the allowlist but applies its own safety rules (no internal IPs, rate limiting, content-type validation).

---

## Coverage Audit Summary

| Coverage Dimension | Met | AIC | Louvre | SAAM | British Museum | Prado | Rijksmuseum | 88 others |
|-------------------|-----|-----|--------|------|---------------|-------|------------|-----------|
| Museum identity | Yes | Yes | Yes | Yes | Profile only | Profile only | Profile only | Profile only |
| Key collections | API + curated | API + curated | Curated | Curated | None | None | None | None |
| Visitor logistics | Pre-visit planner | Pre-visit planner | Pre-visit planner | Pre-visit planner | None | None | None | None |
| Historical context | Static | Static | Static | Static | None | None | None | None |
| Current exhibitions | API (partial) | API (partial) | None | None | None | None | None | None |
| Gallery layout | Yes | Yes | Yes | Yes | None | None | None | None |
| Walking directions | Yes | Yes | Yes | Yes | None | None | None | None |
| Non-English sources | None | None | None | None | None | None | None | None |

---

## What's Working Well

Despite the structural limitation, the system has excellent **data integrity safeguards**:

1. **Fail-fast architecture**: `assessMuseumCoverage()` correctly rejects tour generation for unsupported museums
2. **Honest messaging**: "We know about this museum, but we don't have verified exhibit data yet"
3. **Provenance tracking**: Every data point carries a `DataProvenance` label
4. **Confidence scoring**: `SOURCE_RELIABILITY` weights are well-calibrated (museum_official: 95, general_knowledge: 50, ai_inference: 40)
5. **Freshness gating**: `refreshMuseumData()` enforces staleness checks with configurable thresholds
6. **Availability filtering**: `applyAvailabilityFilter()` excludes closed galleries and removed exhibits
7. **SSRF protection**: `safe-fetch.ts` prevents server-side request forgery

The system would rather refuse to serve than serve unreliable data. This is the correct architectural decision — but it means 95.8% of museums get zero service.

---

## Remaining Accepted Risks

1. **Static data staleness**: The 4 curated museums' data in `museum-data.ts` has no automated freshness check — a gallery renovation could go undetected
2. **AIC API dependency**: If `api.artic.edu` goes down, AIC falls back to hardcoded data
3. **Met ingestion pipeline**: Requires database access — may not be active in all deployment environments
4. **Pre-visit planner staleness**: Hours/prices in `pre-visit-planner.ts` are manually maintained with `lastVerified` dates

---

## Changes Made

| File | Change | Severity |
|------|--------|----------|
| `src/lib/credibility.ts` | Added `CredibilityTier` type; rewrote `generateCredibilityIntro()` with three provenance-honest tiers | P0 |
| `src/lib/spoken-script.ts` | Updated credibility intro call to determine tier from actual `provenanceInfo` | P0 |

**Total P0 Fixes**: 2 (both addressing credibility fabrication)  
**New Compilation Errors**: 0  
**New Linting Errors**: 0

---

## Verdict

**Is the retrieval pipeline ready for global public use?**

**No.** The system can generate high-quality tours for 4 museums (Met, AIC, Louvre, Smithsonian) using a combination of API data and curated profiles. For the remaining 91 listed museums and unlimited unlisted museums, it correctly refuses rather than fabricating — which is the right behavior, but means the product serves <5% of global demand.

**Priority roadmap to fix:**
1. (P0) Add web search integration — unlocks all 95+ museums
2. (P0) Build source classifier — prevents reseller/SEO contamination
3. (P0) Implement multilingual queries — serves non-English museums correctly
4. (P1) Expand API integrations — Rijksmuseum, V&A, Europeana have free APIs
5. (P1) Add the credibility tier system to remaining code paths
