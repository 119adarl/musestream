# ADR-005: Closed Data Model — No General Web Retrieval

**Status:** Accepted  
**Date:** 2026-02-09  
**Deciders:** Engineering team  
**Source reports:** `RETRIEVAL_QUALITY_QA_REPORT.md`, `RETRIEVAL_QA_REPORT.md`

## Context

Most AI assistants retrieve information from the web at runtime (RAG with web search, live scraping, etc.). For a museum guide, this introduces risks: ticket reseller sites could outrank official sources, outdated blog posts could provide wrong opening hours, and scraping museum websites raises legal and ethical concerns.

## Decision

**The system operates on a closed-data model with only pre-approved data sources.** There is no general web search, no web scraping, and no runtime URL fetching beyond explicitly allowlisted domains.

Data sources (in order of trust):
1. **Official museum APIs** — Art Institute of Chicago, Metropolitan Museum of Art (live, verified).
2. **Static curated data** — Hand-curated gallery layouts and exhibit data in `museum-data.ts`.
3. **World museums directory** — Metadata-only registry (name, city, address) — no exhibit data.
4. **Domain-allowlisted fetcher** — `safeFetch()` can only reach 4 pre-approved domains, with SSRF protection.

What does NOT exist:
- No web search integration (Google, Bing, Brave, Tavily).
- No web scraping capability.
- No general-purpose URL fetching.
- No source ranking algorithm.

## Consequences

**Positive:**
- Zero risk of serving content from unreliable web sources.
- No legal risk from scraping museum websites.
- No SSRF attack surface from user-influenced URLs.
- Fully auditable — every piece of data can be traced to a known source.

**Negative:**
- For 90+ listed museums, the system has zero exhibit data and correctly refuses to generate tours.
- Adding new museums requires explicit data curation or API integration — no "just Google it" shortcut.
- The system cannot answer questions about topics not in its database.
- Static data can become stale without active refresh mechanisms.
