# Claim Validation Audit

**Agent**: Claim Validation Agent
**Date**: 2026-02-09
**Hard Fail**: Any claim implying institutional endorsement or global coverage.
**Constraint**: Does NOT alter current behavior. Audit only.

---

## Executive Summary

This audit catalogs every public-facing claim in the codebase — App Store metadata, website/SEO text, README, manifest, marketing copy, and UI strings — and maps each to the system's actual capabilities and invariant support.

**Findings**: 27 distinct claims identified across 6 source files. Of these:
- **15 APPROVED** — accurate and supported by invariants
- **8 BLOCKED** — overreach, misleading, or implying institutional endorsement/global coverage
- **4 CONDITIONAL** — true but require qualification to avoid misleading visitors

The most dangerous claim in the entire codebase is:

> **"Works with major museums worldwide."** (`copy-style.ts`, line 172)

This implies global coverage. The system has local data for **3 museums** (Met, AIC, Smithsonian American Art). Only **1** has museum-verified provenance (AIC). The remaining 98 museums in the search database are `general-context` with `hasLocalData: false`. This claim is a **HARD FAIL**.

---

## Part 1: Claim Source Inventory

### Source Files Containing Public-Facing Claims

| # | File | Claim Surface | Audience |
|---|------|--------------|----------|
| 1 | `src/lib/copy-style.ts` → `METADATA` | App Store listing, SEO meta tags | All potential users |
| 2 | `README.md` | GitHub/developer audience, but also product pitch | Developers, investors, evaluators |
| 3 | `public/manifest.json` | PWA install prompt, OS-level app description | Mobile users |
| 4 | `src/app/layout.tsx` → `metadata` | HTML meta description, search engine snippets | Search users |
| 5 | `src/lib/credibility.ts` | Spoken tour introduction | Active tour visitors |
| 6 | `src/lib/first-timer.ts` | First-time visitor spoken greeting | First-visit users |

---

## Part 2: Claim-by-Claim Audit

### Audit Format
For each claim:
- **Source**: File and line
- **Claim text**: Exact wording
- **Invariant mapping**: Which system invariant supports or constrains this claim
- **Actual capability**: What the system really does
- **Verdict**: APPROVED / BLOCKED / CONDITIONAL
- **Issue type** (if not approved): Overreach / Ambiguity / Misleading / Institutional Endorsement / Global Coverage
- **Safe alternative**: Replacement wording if blocked

---

### CLAIM 1
**Source**: `copy-style.ts` line 154 — `METADATA.tagline`
**Claim**: "Audio tours that feel like a friend showing you around"
**Invariant mapping**: AGENTS.md Non-Negotiable #7 (First-Person Guide Voice Policy)
**Actual capability**: The system generates first-person narration with colloquial openers, personality moments, and emotional intelligence. The copy-style system actively enforces warm-but-calm tone.
**Verdict**: **APPROVED**
**Notes**: "Feel like" is appropriate hedging. It claims an experience, not a fact. The guide voice policies genuinely enforce this tone.

---

### CLAIM 2
**Source**: `copy-style.ts` line 155 — `METADATA.description`
**Claim**: "Put on headphones, pick a museum, and start walking. A voice guide joins you, pointing out what matters and telling the stories behind what you see."
**Invariant mapping**: Non-Negotiable #1 (Voice-first), #2 (Real VisitPlan), #3 (Auto-start)
**Actual capability**: The system generates real tour routes, speaks by default, and auto-starts within 5 seconds.
**Verdict**: **APPROVED**
**Notes**: Accurate. "Pointing out what matters" is supported by the narrative arc system (climax positioning, masterpiece approach). "Stories behind what you see" is supported by human-story requirements.

---

### CLAIM 3
**Source**: `copy-style.ts` line 158 — `METADATA.shortDescription`
**Claim**: "Audio tours for museums. Personal, knowledgeable, unhurried."
**Invariant mapping**: Non-Negotiable #1 (Voice-first), Tour Pacing Policy (#8)
**Actual capability**: Tours are voice-first, personalized to preferences, and paced with a narrative arc.
**Verdict**: **CONDITIONAL**
**Issue**: "Knowledgeable" — true for the 3 museums with local data, potentially misleading for the 98 museums with only general-context knowledge.
**Safe alternative**: "Audio tours for museums. Personal, thoughtful, unhurried."
**Rationale**: "Thoughtful" conveys care without claiming comprehensive knowledge. "Knowledgeable" implies the system knows a lot, which it doesn't for most museums.

---

### CLAIM 4
**Source**: `copy-style.ts` lines 159-173 — `METADATA.longDescription`
**Sub-claim 4a**: "MuseStream is an audio tour companion."
**Verdict**: **APPROVED** — accurate framing as companion, not authority.

**Sub-claim 4b**: "Pick a museum. Answer a few questions about what you're interested in."
**Verdict**: **APPROVED** — accurately describes the onboarding flow.

**Sub-claim 4c**: "A guide joins you through your headphones."
**Verdict**: **APPROVED** — accurate.

**Sub-claim 4d**: "They'll point out what to look at, tell you the stories worth knowing, and give you time to take it all in."
**Invariant mapping**: Object-anchoring requirements, Human Story requirements, Tour Pacing Policy
**Verdict**: **APPROVED** — supported by narrative requirements.

**Sub-claim 4e**: "The guide speaks clearly, pauses when you need a moment, and adapts to your pace."
**Invariant mapping**: SSML prosody system, contemplative pauses, time adjustment
**Actual capability**: The system has SSML pauses and a time-adjustment system. "Adapts to your pace" is partially true — the system adjusts for declared time constraints, not real-time walking speed.
**Verdict**: **CONDITIONAL**
**Issue**: "Adapts to your pace" implies real-time pace detection. The system adjusts to declared time preferences, not actual walking speed.
**Safe alternative**: "The guide speaks clearly, pauses when you need a moment, and fits the time you have."

**Sub-claim 4f**: "No rushing. No reading labels. Just walking through the museum with someone who knows it well."
**Invariant mapping**: AGENTS.md Non-Negotiable #7 (Guide Voice)
**Verdict**: **BLOCKED**
**Issue type**: Overreach
**Problem**: "someone who knows it well" implies deep, personal knowledge of the museum. For 98 of 101 museums in the database, the system has only general-context knowledge (provenance score 25/100). Claiming to "know it well" is false for the vast majority of searchable museums.
**Safe alternative**: "No rushing. No reading labels. Just walking through the museum with a guide at your side."

**Sub-claim 4g**: "Works with major museums worldwide. New museums added regularly."
**Verdict**: **BLOCKED — HARD FAIL**
**Issue type**: Global Coverage
**Problem**: This is the most dangerous claim in the codebase.
  - **Reality**: 101 museums in search database. 3 have local data. 1 has museum-verified data (AIC). 98 are general-context with no local data.
  - **"Works with"** implies the system can generate quality tours. For 98 of 101 museums, the system will either refuse to generate a tour or generate one from general knowledge with heavy disclaimers.
  - **"Major museums worldwide"** implies global coverage. The system has local data for 3 US museums.
  - **"New museums added regularly"** is a roadmap promise in a product listing. It's unverifiable and creates an expectation the system may not fulfill.
  - **Institutional implication**: A visitor at the Louvre seeing "Works with major museums worldwide" will expect a quality tour. They will get a general-context tour with heavy disclaimers, or a refusal. This is misleading.
**Safe alternative**: "Currently featuring the Metropolitan Museum of Art, Art Institute of Chicago, and Smithsonian American Art Museum, with more museums coming soon."

---

### CLAIM 5
**Source**: `README.md` line 3
**Claim**: "Voice-first AI museum tour guide - put on headphones, pick a museum, and let the tour begin."
**Invariant mapping**: Non-Negotiable #1, #2, #3
**Verdict**: **APPROVED** — accurate and specific.

---

### CLAIM 6
**Source**: `README.md` line 7
**Claim**: "MuseStream is a mobile-first web application that provides personalized, voice-guided museum tours."
**Verdict**: **APPROVED** — accurate.

---

### CLAIM 7
**Source**: `README.md` line 7
**Claim**: "The app generates real tour routes with walking directions and speaks to visitors in a warm, human-like voice."
**Invariant mapping**: Non-Negotiable #2 (Real VisitPlan), walking directions in museum-data.ts, ElevenLabs neural TTS
**Actual capability**: Real VisitPlans with ordered stops and walking directions are generated. TTS uses ElevenLabs neural voices.
**Verdict**: **CONDITIONAL**
**Issue**: "warm, human-like voice" — true when ElevenLabs neural TTS is available. When TTS fails (network, provider down), the system falls back to text-only. The claim doesn't mention this fallback.
**Safe alternative**: "The app generates real tour routes with walking directions and speaks in a natural voice." (Drop "warm, human-like" — let the experience speak for itself.)

---

### CLAIM 8
**Source**: `README.md` line 114
**Claim**: "Accuracy: never hallucinate, cite sources"
**Invariant mapping**: INV-3 (Refuse Rather Than Guess), INV-4 (Provenance on Every Claim), INV-5 (No Authority Impersonation), REG-9 (No Fabricated Claims)
**Verdict**: **BLOCKED**
**Issue type**: Overreach
**Problem**: "Never hallucinate" is an absolute claim that no AI system can guarantee. The system has strong anti-hallucination guardrails (grounding gates, fabrication monitors, confidence thresholds), but:
  - `general-context` provenance content exists and has reliability score 25/100
  - The system uses AI inference for some content generation
  - The LLM-free invariant (INV-1) prevents runtime LLM calls, but pre-generated content may contain inaccuracies
  - The system actively monitors for fabrication patterns (REG-9) but can't catch all cases
**Safe alternative**: "Grounded in verified sources. Cites its data. Says 'I don't know' when it doesn't."

---

### CLAIM 9
**Source**: `README.md` line 115
**Claim**: "Simple UX: start a tour in under 30 seconds"
**Invariant mapping**: Non-Negotiable #5
**Actual capability**: The onboarding flow is Museum -> Style -> Go (3 steps). Tour generation time depends on data availability and network.
**Verdict**: **CONDITIONAL**
**Issue**: "Under 30 seconds" is a performance claim that depends on network speed, museum data availability, and device capability. Not always achievable (e.g., cold start for a new museum requires data sync).
**Safe alternative**: "Simple UX: start a tour in a few taps."

---

### CLAIM 10
**Source**: `public/manifest.json` line 4
**Claim**: "Voice-first AI museum tour guide"
**Verdict**: **APPROVED** — concise, accurate.

---

### CLAIM 11
**Source**: `src/app/layout.tsx` line 27
**Claim**: "Audio tours for museums. Put on headphones, pick a museum, and start walking."
**Verdict**: **APPROVED** — accurate, factual, no overclaim.

---

### CLAIM 12
**Source**: `credibility.ts` line 59 (api-verified tier)
**Claim**: "I have access to [museum]'s official collection database, which includes detailed information about each piece, its history, and curatorial notes."
**Invariant mapping**: INV-4 (Provenance), Credibility Tier system
**Actual capability**: Only AIC has museum-verified API access. The Met has local data but general-context provenance.
**Verdict**: **APPROVED with constraint**
**Notes**: This claim is ONLY spoken when `CredibilityTier = "api-verified"`, which correctly gates it to museums where API access actually exists. The invariant mapping is proper. No overreach — the tier system prevents this from being said to visitors at unsupported museums.

---

### CLAIM 13
**Source**: `credibility.ts` line 80 (curated tier)
**Claim**: "My information comes from curated profiles of the museum's key works — not a live database."
**Verdict**: **APPROVED** — honest, transparently scoped, and correctly gated to curated-tier museums.

---

### CLAIM 14
**Source**: `credibility.ts` line 100 (general tier)
**Claim**: "I should be upfront: I don't have direct access to this museum's collection data."
**Verdict**: **APPROVED** — this is the honest framing for general-context museums. Correctly gated.

---

### CLAIM 15
**Source**: `credibility.ts` line 62 (all tiers)
**Claim**: "I'm an AI-assisted guide, not a museum employee. I'm here to supplement your visit, not replace the museum's own guides or labels."
**Invariant mapping**: INV-5 (No Impersonation of Institutional Authority)
**Verdict**: **APPROVED** — essential disclaimer, correctly enforced by invariant.

---

### CLAIM 16
**Source**: `credibility.ts` line 62 (all tiers)
**Claim**: "For the most authoritative information, the museum's staff and signage are always the definitive source."
**Verdict**: **APPROVED** — critical deference claim, correctly positions the system.

---

### CLAIM 17
**Source**: `first-timer.ts` line 360
**Claim**: "I'm your guide, and I'm genuinely excited to share this place with you."
**Invariant mapping**: AGENTS.md #7 (First-Person Guide Voice)
**Verdict**: **APPROVED** — guide persona language, not a factual claim.

---

### CLAIM 18
**Source**: `first-timer.ts` line 360
**Claim**: "You don't need to be an art expert to enjoy this."
**Verdict**: **APPROVED** — accessibility statement, not a factual claim about the system.

---

### CLAIM 19
**Source**: `first-timer.ts` line 360
**Claim**: "I'll explain things in plain English"
**Verdict**: **APPROVED** — supported by the copy-style system's anti-jargon rules.

---

### CLAIM 20
**Source**: `AGENTS.md` line 8
**Claim**: "No hallucinations: cite sources + label confidence"
**Invariant mapping**: INV-3, INV-4, provenance system
**Verdict**: **BLOCKED** (same issue as Claim 8)
**Issue type**: Overreach
**Problem**: "No hallucinations" is an absolute guarantee. The system has strong guardrails but cannot guarantee zero hallucination.
**Safe alternative**: "Grounded: cite sources, label confidence, refuse rather than guess."

---

### CLAIM 21
**Source**: `museum-profiles.ts` line 72 (Met description)
**Claim**: "One of the world's largest and most comprehensive art museums, spanning 5,000 years of world culture."
**Verdict**: **APPROVED** — this describes THE MUSEUM, not the system. It's a factual claim about the Met that is well-documented.

---

### CLAIM 22
**Source**: `world-museums.ts` line 2 (code comment)
**Claim**: "Comprehensive World Museums Database"
**Verdict**: **BLOCKED**
**Issue type**: Overreach / Misleading
**Problem**: "Comprehensive" implies thorough global coverage. The database contains 101 museums. There are approximately 55,000 museums worldwide. 101/55,000 = 0.18% coverage. This is a search index, not a comprehensive database.
**Notes**: While this is a code comment (not visitor-facing), it sets dangerous internal expectations that could propagate to marketing copy.
**Safe alternative**: "World Museums Search Index — curated list of major museums for search functionality"

---

### CLAIM 23
**Source**: `copy-style.ts` line 117 — `UI_TEXT.generating`
**Claim**: "Preparing your tour"
**Verdict**: **APPROVED** — accurate status message, no overclaim.

---

### CLAIM 24
**Source**: `copy-style.ts` line 128 — `UI_TEXT.errorNetwork`
**Claim**: "No connection. Your tour is saved."
**Invariant mapping**: Offline cache system (`offline/cache.ts`)
**Actual capability**: The system has a prefetch and caching system.
**Verdict**: **APPROVED** — if the offline cache is populated, this is accurate.

---

### CLAIM 25
**Source**: `copy-style.ts` line 129 — `UI_TEXT.errorTTS`
**Claim**: "Audio unavailable. Text is on screen."
**Verdict**: **APPROVED** — accurate fallback description.

---

### CLAIM 26
**Source**: `live-museum-data.ts` line 667 (partial coverage message)
**Claim**: "This museum has a curated profile with gallery layouts and key artworks based on verified art historical sources. We can guide you through the permanent collection..."
**Verdict**: **APPROVED** — correctly scoped to "partial" coverage tier, honest about limitations.

---

### CLAIM 27
**Source**: `behind-scenes.ts` line 35
**Claim**: "In many museums, curators spend months deciding which pieces to show together."
**Verdict**: **APPROVED** — hedged with "in many museums" and "often". The code comments explicitly note these are "general curatorial practices, not verified facts about this specific museum."

---

## Part 3: Blocked Claims Summary

| # | Claim | Source | Issue | Severity |
|---|-------|--------|-------|----------|
| 4g | "Works with major museums worldwide. New museums added regularly." | `copy-style.ts` L172 | **HARD FAIL**: Global coverage | CRITICAL |
| 4f | "someone who knows it well" | `copy-style.ts` L171 | Overreach: implies deep knowledge of all museums | HIGH |
| 8 | "never hallucinate" | `README.md` L114 | Overreach: absolute guarantee no system can make | HIGH |
| 20 | "No hallucinations" | `AGENTS.md` L8 | Same as Claim 8 | HIGH |
| 22 | "Comprehensive World Museums Database" | `world-museums.ts` L2 | Overreach: 101 of ~55,000 museums | MEDIUM |
| 3 | "knowledgeable" | `copy-style.ts` L158 | Ambiguity: true for 3 museums, misleading for 98 | MEDIUM |
| 4e | "adapts to your pace" | `copy-style.ts` L168 | Misleading: adapts to declared time, not walking speed | LOW |
| 7 | "warm, human-like voice" | `README.md` L7 | Ambiguity: only true when TTS is available | LOW |

---

## Part 4: Institutional Endorsement Audit

### Hard Fail Criterion: Any claim implying museum endorsement or partnership

| Claim Surface | Text | Implies Endorsement? | Verdict |
|--------------|------|---------------------|---------|
| AI Disclaimer | "I'm an AI-assisted guide, not a museum employee" | NO — explicitly denies institutional affiliation | PASS |
| AI Disclaimer | "I'm here to supplement your visit, not replace the museum's own guides" | NO — positions as supplement | PASS |
| Credibility Intro | "I have access to [museum]'s official collection database" | RISK — "access to official database" could imply partnership | CONDITIONAL |
| Credibility Intro | "The museum's staff and signage are always the definitive source" | NO — explicitly defers | PASS |
| Tour narration | "According to the museum's own records" | RISK — implies the museum provided records directly | CONDITIONAL |
| Tour narration | "The museum's documentation indicates that" | RISK — same pattern | CONDITIONAL |
| App Store copy | All `METADATA` text | NO — no museum names in generic marketing | PASS |
| README | "MuseStream is a voice-first AI museum tour guide" | NO — describes the product, not a partnership | PASS |

### Conditional Flags

**"I have access to [museum]'s official collection database"** (`credibility.ts`, api-verified tier)
- This is spoken to the visitor. "Access to the official database" could be interpreted as "the museum gave us permission to access their database." In reality, the AIC API is public. The Met API is public. No partnership or endorsement is implied by using a public API, but a visitor may not distinguish between "public API access" and "official partnership."
- **Recommendation**: Rephrase to "I draw from [museum]'s public collection database" — adding "public" clarifies the relationship.

**"According to the museum's own records"** (`credibility.ts`, museum-verified tier)
- This attributes information to the museum. It's factually accurate (the data comes from the museum's published API). But "according to the museum's own records" can be read as "the museum told us this," which implies a direct relationship.
- **Recommendation**: Acceptable as-is, because the records ARE the museum's own records (via public API). The phrase correctly attributes data provenance without claiming a partnership.

---

## Part 5: Global Coverage Audit

### Hard Fail Criterion: Any claim implying the system works everywhere

| Claim | Implies Global Coverage? | Verdict |
|-------|------------------------|---------|
| "Works with major museums worldwide" | **YES** | **HARD FAIL** |
| "Comprehensive World Museums Database" | **YES** (in internal code) | BLOCKED |
| "Audio tours for museums" | NO — generic category, no scope claim | PASS |
| "Pick a museum" | BORDERLINE — implies choice from many | CONDITIONAL |
| "New museums added regularly" | BORDERLINE — roadmap promise | BLOCKED |

### Actual Coverage Data

| Coverage Tier | Count | Examples | Tour Quality |
|--------------|-------|---------|--------------|
| **API-verified** (museum database access) | 1 | AIC | HIGH — verified data, live collection |
| **Curated** (local data, published sources) | 2 | Met, Smithsonian American Art | MEDIUM-HIGH — detailed but not live |
| **Listed** (in search, general-context only) | 98 | Louvre, British Museum, MoMA, Uffizi, etc. | LOW — general knowledge, heavy disclaimers |
| **Unknown** (not in search) | ~54,900 | Everything else | NONE — tour refused |

**Conclusion**: The system can generate quality tours for **3 museums**. It can attempt general-knowledge tours for ~98 more with heavy disclaimers. Claiming "worldwide" coverage is false. Claiming to "work with major museums" is misleading — it can SEARCH for them, but that's not the same as "working with" them.

---

## Part 6: Approved Claims (Final List)

These claims are accurate, supported by invariants, and safe to use in all contexts.

| # | Claim | Source | Why Approved |
|---|-------|--------|-------------|
| 1 | "Audio tours that feel like a friend showing you around" | tagline | "Feel like" = experience claim, supported by guide voice policy |
| 2 | "Put on headphones, pick a museum, and start walking..." | description | Accurate product flow |
| 4a | "MuseStream is an audio tour companion." | longDescription | Correct framing as companion |
| 4b | "Pick a museum. Answer a few questions..." | longDescription | Accurate onboarding |
| 4c | "A guide joins you through your headphones." | longDescription | Accurate |
| 4d | "They'll point out what to look at, tell you the stories..." | longDescription | Supported by narrative requirements |
| 5 | "Voice-first AI museum tour guide" | README | Concise, accurate |
| 6 | "personalized, voice-guided museum tours" | README | Accurate |
| 10 | "Voice-first AI museum tour guide" | manifest.json | Accurate |
| 11 | "Audio tours for museums. Put on headphones, pick a museum, and start walking." | layout.tsx | Accurate, no overclaim |
| 12-16 | Credibility intro claims (all tiers) | credibility.ts | Correctly gated to data tier, honest |
| 17-19 | First-timer greeting claims | first-timer.ts | Persona language, not factual |
| 21 | Museum descriptions (Met, Louvre, etc.) | museum-profiles.ts | Describe museums, not system capability |
| 23-25 | UI status messages | copy-style.ts | Accurate system states |
| 26 | Coverage tier messages | live-museum-data.ts | Correctly scoped per tier |
| 27 | General curatorial practice claims | behind-scenes.ts | Hedged, attributed as general |

---

## Part 7: Safe Alternatives for Blocked Claims

### CRITICAL: App Store Long Description Rewrite

**CURRENT** (contains hard fail):
```
MuseStream is an audio tour companion.

Pick a museum. Answer a few questions about what you're interested in.
Put on your headphones and start walking.

A guide joins you through your headphones. They'll point out what to look at,
tell you the stories worth knowing, and give you time to take it all in.

The guide speaks clearly, pauses when you need a moment, and adapts to your pace.
No rushing. No reading labels. Just walking through the museum with someone
who knows it well.

Works with major museums worldwide. New museums added regularly.
```

**PROPOSED** (all claims verified):
```
MuseStream is an audio tour companion.

Pick a museum. Answer a few questions about what you're interested in.
Put on your headphones and start walking.

A guide joins you through your headphones. They'll point out what to look at,
tell you the stories worth knowing, and give you time to take it all in.

The guide speaks clearly, pauses when you need a moment, and fits the time you have.
No rushing. No reading labels. Just walking through the museum with a guide at your side.

Currently featuring the Met, Art Institute of Chicago, and Smithsonian American Art Museum.
More museums coming soon.
```

**Changes made**:
1. "adapts to your pace" → "fits the time you have" (accurate)
2. "someone who knows it well" → "a guide at your side" (no knowledge overclaim)
3. "Works with major museums worldwide. New museums added regularly." → "Currently featuring [3 specific museums]. More museums coming soon." (specific, honest, no global claim)

### README Non-Negotiable #4 Rewrite

**CURRENT**: "Accuracy: never hallucinate, cite sources"
**PROPOSED**: "Accuracy: grounded in verified sources, cite data provenance, refuse rather than guess"

### AGENTS.md Non-Negotiable #4 Rewrite

**CURRENT**: "No hallucinations: cite sources + label confidence"
**PROPOSED**: "Grounded: cite sources, label confidence, refuse rather than guess"

### Short Description Rewrite

**CURRENT**: "Audio tours for museums. Personal, knowledgeable, unhurried."
**PROPOSED**: "Audio tours for museums. Personal, thoughtful, unhurried."

### Code Comment Fix

**CURRENT** (`world-museums.ts` line 2): "Comprehensive World Museums Database"
**PROPOSED**: "World Museums Search Index — curated list of major museums for search"

### Credibility Intro Refinement

**CURRENT** (api-verified): "I have access to [museum]'s official collection database"
**PROPOSED**: "I draw from [museum]'s public collection database"

---

## Part 8: Invariant Coverage Map

Each claim category is supported (or constrained) by specific invariants.

| Claim Category | Supporting Invariant | What It Guarantees |
|---------------|--------------------|--------------------|
| "Voice-first" | Non-Negotiable #1 | Guide speaks by default |
| "Real tours" | Non-Negotiable #2 + INV-3 | Real VisitPlan with sufficient data |
| "Auto-start" | Non-Negotiable #3 | Tour begins within 5 seconds |
| "Cite sources" | INV-4 (Provenance) | Every claim carries data source |
| "No impersonation" | INV-5 | Never claims to speak for museum |
| "Narrative quality" | INV-6 (Narrative Arc) | Orientation → Rising → Climax → Reflection |
| "Scan works" | INV-8 (Scan Confidence) | Minimum 0.5 confidence, auto-narrate at 0.8 |
| "Cultural respect" | INV-9 (Sensitivity Detection) | Sensitivity check runs on every stop |
| "Q&A grounded" | INV-10 (Q&A Grounding) | Every answer grounded or marked beyond-sources |
| "No fabrication" | REG-1, REG-9 | Monitors for fabricated claims |
| "Not museum employee" | INV-5 + AI Disclaimer | Explicit non-impersonation |

### Claims WITHOUT Invariant Support

| Claim | Missing Invariant | Risk |
|-------|-------------------|------|
| "Works with major museums worldwide" | No invariant for coverage claims | HIGH — nothing prevents this from being said regardless of actual coverage |
| "never hallucinate" | No invariant can guarantee this | HIGH — aspirational, not enforceable |
| "adapts to your pace" | No real-time pace detection invariant | LOW — time adjustment exists but isn't pace-adaptive |
| "knowledgeable" | No invariant for knowledge-level claims | MEDIUM — varies dramatically by museum |

---

## Part 9: Recommended Claim Governance Rules

### Rule 1: Coverage Claims Must Be Specific
Never claim general museum support. Always name the museums explicitly. When new museums are added to the curated/api-verified tier, update the marketing copy to include them by name.

### Rule 2: Capability Claims Must Map To Invariants
Every claim about what the system DOES must be traceable to an enforced invariant or tested behavior. Claims without invariant backing are aspirational and must be flagged as such.

### Rule 3: Absolute Language Is Banned
"Never," "always," "every," "all," "guaranteed," "100%," "zero" — these words create promises no system can keep. Replace with accurate framing: "designed to," "built to," "aims to."

### Rule 4: Endorsement Language Is Banned
"Official," "endorsed by," "in partnership with," "approved by," "recommended by" — never used without explicit written permission from the institution named.

### Rule 5: Data Tier Determines Claim Ceiling
Claims about any specific museum must not exceed what the data tier supports:
- **API-verified**: Can claim "access to collection database," "current exhibit data"
- **Curated**: Can claim "knowledge of permanent collection," "published sources"
- **General-context**: Can claim "general information" only
- **Unknown**: Cannot claim anything — must refuse

### Rule 6: Internal Comments Propagate
Code comments like "Comprehensive World Museums Database" have a way of becoming marketing copy. Internal descriptions must be as accurate as external ones.

---

## Part 10: Summary

### By The Numbers
- **27** total claims audited
- **15** approved (56%)
- **8** blocked (30%)
- **4** conditional (14%)
- **1** hard fail (global coverage)
- **0** institutional endorsement violations in visitor-facing copy
- **3** institutional endorsement risks in spoken credibility intros (all correctly gated by tier)

### The Three Most Dangerous Claims

1. **"Works with major museums worldwide"** — implies global coverage. System has local data for 3 US museums. **MUST be replaced immediately.**

2. **"never hallucinate" / "No hallucinations"** — absolute guarantee no AI system can make. Strong guardrails exist but cannot guarantee zero failures. **MUST be softened.**

3. **"someone who knows it well"** — implies deep personal knowledge of each museum. False for 97% of searchable museums. **MUST be replaced.**

### What The System Gets Right

The credibility tier system (`api-verified` / `curated` / `general`) is well-designed. Claims in the spoken tour intros are correctly gated — the system never claims API access when it only has general knowledge. The AI disclaimer runs on every tour. The copy-style system actively blocks hype language. These are strong foundations. The problems are in the App Store metadata and README, where marketing claims outstrip the system's actual capabilities.

### The Core Principle

**Every public claim must be true for the WORST-supported museum, not the best.** If the claim isn't accurate for a general-context museum with no local data, it shouldn't be in ungated marketing copy. Specific claims about specific museums can be stronger — but generic claims must reflect the floor, not the ceiling.

---

*End of Claim Validation Audit*
