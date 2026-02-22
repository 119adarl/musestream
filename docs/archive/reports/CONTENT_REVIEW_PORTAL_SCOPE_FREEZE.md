# Content Review Portal — v1 Pilot Scope Freeze

**Agent**: Content Review Portal Scope Freezer
**Date**: February 9, 2026
**Authority**: This document defines the MINIMUM review portal required for institutional pilots. It supersedes the full architecture in `CONTENT_REVIEW_PORTAL_REPORT.md`, which remains the long-term roadmap.
**Hard Fail**: Any design that allows AI content to ship as museum voice without approval.

---

## 0. Current State: Why This Freeze Exists

The system currently has **zero institutional review capability**. All content flows directly from generation to visitor:

```
museum-data.ts → tour-content-generator.ts → spoken-script.ts → TTS → visitor ears
```

No museum staff member ever sees, approves, or edits what the AI says about their collection. For consumer use (where the AI clearly identifies itself and disclaims authority), this is acceptable. For institutional pilots (where a museum partner's name is attached), this is a **Hard Fail**.

The full `CONTENT_REVIEW_PORTAL_REPORT.md` designs a comprehensive system with 3 operating modes, multi-reviewer gates, community consultation tracking, NAGPRA compliance, repatriation tracking, and auto-flag rules engines. That is the right long-term architecture. But a pilot needs to launch with the minimum viable subset.

This document freezes that subset.

---

## 1. Content Requiring Review

### 1A. Complete Inventory of Content Surfaces

Every piece of content the system produces, mapped to its source, whether it reaches visitors, and whether it requires institutional review for pilots.

| # | Content Surface | Source File(s) | Visitor-Facing | Review Required for Pilots |
|---|----------------|----------------|----------------|---------------------------|
| 1 | **Tour stop narration** (SSML spoken script) | `spoken-script.ts`, `tour-content-generator.ts` | YES — audio | **CRITICAL** |
| 2 | **Tour stop text** (whyThisStopMatters, whatToNotice, humanStory, emotionalHook) | `tour-content-generator.ts` | YES — UI cards | **CRITICAL** |
| 3 | **Factual claims** (dates, artist names, attributions, medium, provenance) | `museum-data.ts`, `tour-content-generator.ts` | YES — narration + UI | **CRITICAL** |
| 4 | **Cultural sensitivity framing** (colonial, repatriation, sacred, living-culture) | `cultural-sensitivity.ts` | YES — narration | **CRITICAL** |
| 5 | **Walking directions** (spatial cues between stops) | `museum-data.ts` (walkingDirections) | YES — audio + UI | **HIGH** |
| 6 | **Pass-by narration** (mid-walk commentary) | `museum-data.ts` (passByNarration) | YES — audio | **HIGH** |
| 7 | **Credibility introduction** (AI disclaimer, source framing, how-we-know) | `credibility.ts` | YES — audio (tour start) | **MEDIUM** (template, pre-reviewed in QA) |
| 8 | **Museum character description** | `museum-data.ts` (character field) | YES — orientation | **HIGH** |
| 9 | **Artifact scan match descriptions** | `scan/route.ts`, provider data | YES — scan UI | **HIGH** |
| 10 | **Q&A response templates** (acknowledgments, reconnections, beyond-sources refusals) | `live-guide-qa.ts`, `grounded-qa.ts` | YES — audio | **MEDIUM** (template phrases, not museum-specific) |
| 11 | **Uncertainty handling language** (acknowledgments, suggestions) | `uncertainty-handling.ts` | YES — narration | **MEDIUM** (template phrases) |
| 12 | **Error / refusal messages** | `errors/messages.ts` | YES — UI | **LOW** (operational, already reviewed) |
| 13 | **Visit summary / shareable quotes** | `visit-summary.ts`, `museum-personality.ts` | YES — sharing UI | **LOW** (generic, not museum-specific claims) |
| 14 | **Copy style / metadata** (App Store text, taglines) | `copy-style.ts` | YES — store listing | **OUT OF SCOPE** (not per-museum) |
| 15 | **Audience adaptations** (family, expert, casual tone shifts) | `audience/content-adapter.ts` | YES — narration variants | **DEFERRED** to Phase 2 |
| 16 | **Social mode adjustments** (solo, date, friends, family) | `social-context.ts` | YES — narration variants | **DEFERRED** to Phase 2 |
| 17 | **Micro-learning chunks** | `micro-learning.ts` | YES — optional deep dives | **DEFERRED** to Phase 2 |
| 18 | **Delight moments** (playful asides) | `delight-moments.ts` | YES — audio | **DEFERRED** to Phase 2 |
| 19 | **Behind-the-scenes insights** | `behind-scenes.ts` | YES — audio | **DEFERRED** to Phase 2 |
| 20 | **Tour quality gate parameters** | `tour-content-generator.ts` constants | NO — internal | **NOT REQUIRED** |
| 21 | **Provenance confidence scores** | `provenance/confidence.ts` | NO — internal scoring | **NOT REQUIRED** |
| 22 | **TTS / SSML parameters** | `voice-config.ts`, SSML builder | NO — audio engineering | **NOT REQUIRED** |

### 1B. What a Pilot Museum Reviewer Must See

For a v1 pilot, the museum reviewer must be able to review **three categories** of content:

#### Category 1: TOURS (Critical)

Everything a visitor hears during a tour at this museum:

| Element | What Reviewer Sees | What Reviewer Can Do |
|---------|-------------------|---------------------|
| **Stop narration** (per stop) | Full spoken text, plain and SSML | Approve / Reject / Edit / Flag |
| **Factual claims** (per stop) | Highlighted: artist names, dates, attributions, medium | Correct inline |
| **Walking directions** (per transition) | Spoken walking cues between galleries | Approve / Reject / Edit |
| **Pass-by narration** (per transition) | Mid-walk commentary text | Approve / Reject / Edit |
| **Museum character description** | Opening orientation text | Approve / Reject / Edit |
| **Tour theme** (centralQuestion, closingReflection) | Narrative framing | Approve / Reject |

The reviewer sees the tour as a visitor would experience it: stop by stop, in walking order, with all spoken text visible.

#### Category 2: ARTIFACT SCAN TEMPLATES (High)

What a visitor sees when they scan an artwork label:

| Element | What Reviewer Sees | What Reviewer Can Do |
|---------|-------------------|---------------------|
| **Match result title** | Object title as displayed | Verify / Correct |
| **Match result description** | Short description shown on match | Approve / Reject / Edit |
| **Context line** | Gallery location shown | Verify / Correct |

The reviewer sees each scannable artwork with its title, description, and location as the scan UI would display it.

#### Category 3: SENSITIVITY LANGUAGE (Critical)

Cultural sensitivity framing applied to specific objects in the museum's collection:

| Element | What Reviewer Sees | What Reviewer Can Do |
|---------|-------------------|---------------------|
| **Origin acknowledgments** | "This comes from {origin}..." phrases applied to their objects | Approve / Reject / Edit / Block |
| **Acquisition context** | "How this reached the museum" framing | Approve / Reject / Edit / Block |
| **Sacred context** | "This object holds spiritual significance..." phrasing | Approve / Reject / Edit / Block |
| **Colonial context** | Power-dynamics framing | Approve / Reject / Edit / Block |
| **Interpretation caveats** | "Multiple interpretations exist..." language | Approve / Reject / Edit |

The reviewer sees sensitivity language in context — attached to the specific stop where it appears, not as abstract templates.

---

## 2. Review Roles

### 2A. Role Definitions for v1 Pilots

The minimum role set. Complex multi-reviewer routing (legal gates, community consultation, decolonization committees) is Phase 2+.

| Role | Permissions | Who Holds It | Required for Pilot |
|------|------------|--------------|-------------------|
| **Museum Reviewer** | View all content for their museum. Approve, reject, flag, edit any content unit. Add comments. | Museum curator, education director, or designated staff member | **YES — at least 1** |
| **Museum Admin** | Everything Reviewer can do, plus: manage reviewer accounts, set museum preferences (terminology, blocked objects), view audit trail, publish approved content | Museum director or senior designated staff | **YES — exactly 1** |
| **MuseStream Operator** | View all museums. Trigger content regeneration. View audit trail. Cannot approve on behalf of museum. Cannot edit museum content. | MuseStream internal staff | **YES — at least 1** |

### 2B. Role Constraints (Hard Rules)

| Constraint | Rationale |
|-----------|-----------|
| Only Museum Reviewer or Museum Admin can APPROVE content | The museum owns its voice. MuseStream operators cannot approve on behalf of the museum. |
| Only Museum Admin can PUBLISH (move from Approved to Published) | Final sign-off must be a named senior authority at the museum. |
| MuseStream Operator can NEVER edit or approve museum content | Prevents MuseStream from accidentally speaking as the museum. |
| Every approval is attributed to a named person with a timestamp | Audit trail is non-negotiable. |
| A reviewer cannot approve their own edits | If a reviewer edits content, a different reviewer (or the admin) must approve the edited version. |

### 2C. Simple Mode (1-2 Person Museums)

For small museums with limited staff:

- Museum Admin IS the Museum Reviewer (same person, both roles)
- The "cannot approve own edits" rule is relaxed: a single-person museum admin can edit AND approve, but the audit trail records both actions separately
- No delegation, no routing, no escalation — one person does everything
- The portal must be learnable in under 30 minutes

---

## 3. Approval States

### 3A. State Machine (v1 Pilot — Simplified)

The full architecture defines 8 states (DRAFT, UNDER_REVIEW, APPROVED, PUBLISHED, ARCHIVED, REJECTED, FLAGGED, ESCALATED, RESOLVED). For v1 pilots, we freeze at **5 states**:

```
                    ┌──────────────┐
                    │    DRAFT     │ ← System generates content
                    └──────┬───────┘
                           │ Museum reviewer opens review
                           ▼
                    ┌──────────────┐
                    │ UNDER_REVIEW │ ← Assigned to reviewer
                    └──────┬───────┘
                           │
              ┌────────────┼────────────┐
              ▼            ▼            ▼
       ┌────────────┐ ┌────────┐ ┌───────────┐
       │  REJECTED   │ │APPROVED│ │  FLAGGED  │
       │(with notes) │ │        │ │(with note)│
       └──────┬──────┘ └───┬────┘ └─────┬─────┘
              │            │            │
              │            ▼            │ (Admin resolves)
              │     ┌────────────┐      │
              │     │ PUBLISHED  │ ◄────┘ (after resolution → approved → published)
              │     └────────────┘
              │
              ▼
       ┌────────────┐
       │   DRAFT    │ ← System regenerates with feedback
       └────────────┘
```

### 3B. State Definitions

| State | Who Creates It | What Happens Next | Timeout |
|-------|---------------|------------------|---------|
| **DRAFT** | System (auto-generates content) | Waits for reviewer to begin review | None — stays in draft until opened |
| **UNDER_REVIEW** | Reviewer opens the content | Reviewer reads, edits, and decides | 14 days — then reminder sent |
| **APPROVED** | Reviewer clicks "Approve" | Admin publishes, or content auto-queues for admin sign-off | None |
| **REJECTED** | Reviewer clicks "Reject" + writes reason | Returns to DRAFT. System regenerates incorporating feedback. Reviewer sees what changed. | None |
| **FLAGGED** | Reviewer clicks "Flag" + selects concern category | Routes to Museum Admin for resolution. Admin can approve, reject, or escalate externally. | 7 days — then escalation reminder |
| **PUBLISHED** | Museum Admin clicks "Publish" on approved content | Content is now served to visitors | None — stays published until replaced |

### 3C. Flag Categories (v1 Pilot Set)

| Category | Meaning | Example |
|----------|---------|---------|
| **Factual Error** | A date, name, attribution, or claim is wrong | "This painting is dated 1642, not 1648" |
| **Tone / Voice** | Language doesn't match museum's institutional voice | "Too casual for our museum" / "Too academic for our visitors" |
| **Sensitivity Concern** | Cultural, political, or ethical issue | "This acquisition language is politically loaded" |
| **Safety** | Content could cause physical harm or distress | "Don't tell visitors to touch the glass" |
| **Missing Context** | Important information is absent | "This doesn't mention the ongoing repatriation discussion" |

### 3D. Versioning (v1 Pilot — Minimal)

Every content unit maintains a version history:

| Field | Description |
|-------|-------------|
| **Version number** | Sequential integer (v1, v2, v3...) |
| **Author** | "system" or named staff member |
| **Timestamp** | ISO 8601, UTC |
| **Action** | "generated" / "edited" / "approved" / "rejected" / "published" |
| **Diff** | What changed from previous version (text diff) |
| **Reason** | Free-text explanation ("curator feedback", "date correction", etc.) |

Version history is **append-only**. No deletions. No overwrites. This is the audit trail.

---

## 4. Audit Trail Requirements

### 4A. What Is Logged

Every action on every content unit:

| Event | Logged Fields |
|-------|--------------|
| Content generated | museum_id, content_unit_id, content_type, version, timestamp, source_data_hash |
| Review started | reviewer_id, reviewer_name, reviewer_role, timestamp |
| Content edited | editor_id, editor_name, version_before, version_after, diff, timestamp |
| Content approved | approver_id, approver_name, approver_role, version, timestamp |
| Content rejected | rejector_id, rejector_name, reason, version, timestamp |
| Content flagged | flagger_id, flagger_name, flag_category, note, version, timestamp |
| Flag resolved | resolver_id, resolver_name, resolution, version, timestamp |
| Content published | publisher_id (museum admin), publisher_name, version, timestamp |
| Content regenerated | trigger (feedback / data update / manual), previous_version, new_version, timestamp |

### 4B. Audit Trail Rules

| Rule | Rationale |
|------|-----------|
| **Append-only** — no event can be deleted or modified | Legal defensibility. If a museum asks "who approved this claim about our collection," we must have an immutable answer. |
| **Named humans** — every approval and edit is attributed to a named person, not a role or anonymous ID | Accountability. "Approved by Museum Reviewer" is not sufficient. "Approved by Dr. Sarah Chen, Curator of Asian Art" is. |
| **Timestamped in UTC** | Unambiguous ordering across time zones. |
| **Content hash** — every published version has a SHA-256 hash of the exact content served to visitors | Proves what visitors actually heard. If a dispute arises, the hash proves the exact content at the time. |
| **Exportable** — Museum Admin can export the full audit trail for their museum as CSV or PDF | Museums need this for their own records, board reporting, and legal compliance. |

### 4C. What Is NOT Logged in v1

- Visitor interactions (who listened to which tour) — separate analytics system, not review portal
- Internal MuseStream engineering changes — tracked in git, not in the review audit trail
- Content that was never reviewed (e.g., abandoned drafts from testing) — only content that entered review is logged

---

## 5. Explicit Exclusions (Not Required for v1 Pilots)

This is the most important section. Every feature below is explicitly **out of scope** for the v1 pilot review portal. Including any of them in the pilot scope would delay launch without proportional risk reduction.

### 5A. OUT OF SCOPE — Features

| Feature | Why Excluded | When to Add |
|---------|-------------|-------------|
| **Multi-reviewer gates** (legal + curatorial + community) | v1 pilots are with cooperative museums, not contested-collection institutions. Single-reviewer flow is sufficient. | Phase 2 — when onboarding museums with complex governance (British Museum, indigenous collections) |
| **Community consultation tracking** | No v1 pilot museum has NAGPRA obligations or indigenous consultation requirements. | Phase 2 — when onboarding anthropology museums, indigenous collections |
| **Auto-flag rules engine** (keyword → mandatory review) | Manual review of all content is more reliable at pilot scale (5 museums, ~35 stops each). Auto-flagging adds engineering complexity without reducing reviewer workload at this scale. | Phase 2 — when content volume exceeds manual review capacity |
| **Approved phrasing library** (museum uploads locked sentences) | v1 reviewers can edit text directly. A formal phrasing library is a governance feature for large institutions. | Phase 2 — when museums request it |
| **Object-level content blocking** (sacred/restricted registry) | No v1 pilot museum has objects that must never be described. The Louvre, Met, AIC, Smithsonian, and Rijksmuseum don't have NAGPRA-listed objects in their tour routes. | Phase 2 — when onboarding museums with restricted objects |
| **Museum-authored mode** (museum writes all content, system delivers) | v1 pilots use AI-generated + reviewed mode. Museum-authored mode is for memorial/state/tribal museums — none of which are v1 pilots. | Phase 2 — when onboarding memorial or community museums |
| **Hybrid mode** (some AI, some museum-authored per gallery) | Adds architectural complexity. All v1 pilot content is AI-generated + reviewed. | Phase 2 |
| **Terminology preferences per museum** | v1 reviewers can edit text to use preferred terms. A formal terminology system is Phase 2. | Phase 2 |
| **Repatriation status tracking** | Not relevant for v1 pilot museums. | Phase 3 |
| **Decolonization review layer** | Not relevant for v1 pilot museums. | Phase 3 |
| **Faculty tour request mode** | University museums are not v1 pilots. | Phase 3 |
| **Docent program integration** | Not needed for pilot validation. | Phase 3 |
| **Print-friendly review export** | Nice-to-have. Digital review is sufficient for v1 pilot museums. | Phase 2 |
| **Spanish dialect selector** | Language variant support is a localization feature, not a review feature. | Localization roadmap |
| **Review portal localization** (non-English portal UI) | v1 pilot museums use English. Louvre pilot contact speaks English. | Phase 2 — when onboarding non-English-primary museums |
| **Dynamic Q&A review** (reviewing individual Q&A responses) | Q&A responses are template-based and grounded in reviewed data. Reviewing individual runtime responses is not feasible at v1. Templates were reviewed in QA. | Phase 2 — when Q&A pipeline evolves |
| **Audience adaptation review** (reviewing family/expert/casual variants separately) | v1 pilots launch with a single audience profile. Variant review is Phase 2. | Phase 2 |
| **Museum CMS integration API** | No v1 pilot museum has requested CMS integration. | Phase 3 |
| **Exhibit status management** (active/maintenance/closed toggleable by museum) | Static curated data covers permanent collections. Exhibit status is a live-data feature. | Phase 2 — when sync providers are active |

### 5B. OUT OF SCOPE — Content Types

| Content Type | Why Excluded from Review | Reasoning |
|-------------|------------------------|-----------|
| **AI disclaimer / credibility intro** | Template text, not museum-specific. Already reviewed in QA. Same across all museums within a tier. | If a museum objects to the AI disclaimer wording, it becomes a product-level change, not a per-museum review item. |
| **Error / refusal messages** | Operational text. Not attributed to the museum. Already reviewed in QA across 8 languages. | "We don't have data for this museum yet" is MuseStream speaking, not the museum. |
| **Visit summary / personality / shareable quotes** | Generic visitor-engagement content. Not attributed to the museum. Does not make claims about the collection. | "You're The Scholar! You dive deep and ask questions." — this is not museum voice. |
| **Delight moments / behind-scenes / micro-learning** | Supplementary narration features that will be disabled for v1 pilots. | Pilot tours use core narration only. Supplementary features launch after core review workflow is validated. |
| **TTS parameters / SSML markup** | Audio engineering, not content. Voice quality is MuseStream's responsibility, not the museum's. | Museum reviews the words, not the prosody. |
| **Tour quality gate parameters** | Internal operational thresholds. Not visitor-facing. | MIN_STOPS=6 is a product decision, not a museum review item. |
| **Provenance confidence scores** | Internal scoring. Informs the system's behavior but is not shown to visitors or attributed to the museum. | The museum sees the resulting narration, not the scores behind it. |

### 5C. OUT OF SCOPE — Operational Capabilities

| Capability | Why Excluded |
|-----------|-------------|
| **Automated content regeneration from feedback** | v1: MuseStream operator manually regenerates content based on reviewer notes. No AI-in-the-loop regeneration. |
| **Real-time review notifications** (push/email) | v1: MuseStream operator manually notifies reviewers when content is ready. Email notifications are Phase 2. |
| **Review analytics dashboard** (time-to-review, approval rates) | Not needed for pilot scale. |
| **Batch operations** (approve all stops at once) | Pilots have ~7 stops per museum. Per-stop review is manageable. Phase 2. |
| **Content scheduling** (publish at future date) | v1: publish immediately on admin approval. |

---

## 6. MVP Portal Specification

### 6A. Architecture

The v1 review portal is a **web application** accessible to museum staff via a browser. It is a separate application from the visitor-facing product.

**Stack**: Same as main app (Next.js) — shared codebase, separate route group (`/review/`), authentication-gated.

### 6B. Pages

| Page | Purpose | Accessible To |
|------|---------|--------------|
| `/review/login` | Email/password authentication | All roles |
| `/review/dashboard` | Content pipeline overview: drafts, under review, approved, published, flagged | All roles |
| `/review/museum/:id/tour/:tourId` | Tour review view: all stops in walking order, with full narration, walking directions, and sensitivity language | Reviewer, Admin |
| `/review/museum/:id/tour/:tourId/stop/:stopId` | Single stop detail view: narration text, factual claims highlighted, cultural sensitivity annotations, edit capability | Reviewer, Admin |
| `/review/museum/:id/scans` | Artifact scan templates: list of scannable objects with title, description, gallery context | Reviewer, Admin |
| `/review/museum/:id/sensitivity` | Cultural sensitivity language applied to this museum's objects, in context | Reviewer, Admin |
| `/review/museum/:id/audit` | Audit trail for this museum: who did what, when, to which content | Admin, Operator |
| `/review/museum/:id/settings` | Museum preferences: contact info, reviewer accounts, museum character override | Admin |
| `/review/admin` | MuseStream operator view: all museums, regeneration triggers, system health | Operator |

### 6C. Tour Review View (`/review/museum/:id/tour/:tourId`)

This is the primary review interface. It shows the tour as a visitor would experience it:

```
┌─────────────────────────────────────────────────────────┐
│  Rijksmuseum — Tour Review                    [DRAFT]   │
│  Theme: "The Dutch Golden Age and Its Legacy"           │
│  7 stops • ~45 min • Generated Feb 9, 2026              │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌─ Stop 1: The Great Hall ──────────── [PENDING] ──┐   │
│  │                                                   │   │
│  │  🔊 Spoken narration:                             │   │
│  │  "You're standing in Pierre Cuypers'              │   │
│  │   cathedral-like entrance hall..."                 │   │
│  │                                                   │   │
│  │  📋 Factual claims:                               │   │
│  │  • "Pierre Cuypers" — architect name              │   │
│  │  • "1885" — construction date                     │   │
│  │  • "decade-long renovation" — 2003-2013           │   │
│  │                                                   │   │
│  │  🚶 Walking to next stop:                         │   │
│  │  "From the Great Hall, take the ground-floor      │   │
│  │   galleries to the left..."                       │   │
│  │                                                   │   │
│  │  [Approve] [Reject] [Flag] [Edit]                 │   │
│  └───────────────────────────────────────────────────┘   │
│                                                         │
│  ┌─ Stop 2: Special Collections ──────── [PENDING] ──┐  │
│  │  ...                                               │  │
│  └────────────────────────────────────────────────────┘  │
│                                                         │
│  ... (remaining stops)                                  │
│                                                         │
│  ┌─ Tour-Level Actions ──────────────────────────────┐  │
│  │  [Approve Entire Tour] [Reject Tour] [Flag Tour]  │  │
│  │  (Tour-level approval requires all stops approved) │  │
│  └────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

### 6D. Stop Detail View (Edit Mode)

When a reviewer clicks "Edit" on a stop:

```
┌─────────────────────────────────────────────────────────┐
│  Stop 3: Gallery of Honour — EDITING                    │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Spoken Narration:                                      │
│  ┌───────────────────────────────────────────────────┐  │
│  │ [editable text area with current narration]        │  │
│  │                                                    │  │
│  │ "Rembrandt's late masterpiece — a tender portrait  │  │
│  │  of a couple whose identity remains debated. Van   │  │
│  │  Gogh stood before it and said he would give ten   │  │
│  │  years of his life to sit in front of it for a     │  │
│  │  fortnight."                                       │  │
│  └───────────────────────────────────────────────────┘  │
│                                                         │
│  ⚠ Sensitivity annotations (if any):                    │
│  [ ] Origin acknowledgment needed                       │
│  [ ] Acquisition context needed                         │
│  [ ] Sacred context needed                              │
│  [x] Interpretation caveat applied                      │
│                                                         │
│  Walking Direction (to this stop):                      │
│  ┌───────────────────────────────────────────────────┐  │
│  │ [editable text area]                               │  │
│  └───────────────────────────────────────────────────┘  │
│                                                         │
│  Pass-by Narration (en route to this stop):             │
│  ┌───────────────────────────────────────────────────┐  │
│  │ [editable text area]                               │  │
│  └───────────────────────────────────────────────────┘  │
│                                                         │
│  Reviewer Notes (visible to other reviewers + system):  │
│  ┌───────────────────────────────────────────────────┐  │
│  │ [text area for reviewer comments]                  │  │
│  └───────────────────────────────────────────────────┘  │
│                                                         │
│  [Save Edit] [Cancel] [View Version History]            │
└─────────────────────────────────────────────────────────┘
```

### 6E. Data Model Additions (Minimal)

New tables/models needed for the review portal (extending existing Prisma schema):

```prisma
// Content review state for a tour
model TourReview {
  id             String   @id @default(cuid())
  museumId       String
  tourDataHash   String   // SHA-256 of the generated tour content
  status         String   @default("draft") // draft | under_review | approved | published
  currentVersion Int      @default(1)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  museum         Museum   @relation(fields: [museumId], references: [id])
  stops          StopReview[]
  auditEvents    ReviewAuditEvent[]

  @@index([museumId, status])
}

// Per-stop review state
model StopReview {
  id               String   @id @default(cuid())
  tourReviewId     String
  stopOrder        Int
  stopTitle        String
  
  // Content (versioned — current version)
  narrationText    String   @db.Text
  walkingDirection String?  @db.Text
  passByNarration  String?  @db.Text
  sensitivityNotes String?  @db.Text
  
  // Review state
  status           String   @default("pending") // pending | approved | rejected | flagged
  flagCategory     String?  // factual_error | tone | sensitivity | safety | missing_context
  reviewerNotes    String?  @db.Text
  
  // Version tracking
  version          Int      @default(1)
  editedBy         String?  // reviewer who last edited
  approvedBy       String?  // reviewer who approved
  approvedAt       DateTime?
  
  tourReview       TourReview @relation(fields: [tourReviewId], references: [id])
  
  @@index([tourReviewId])
}

// Immutable audit trail
model ReviewAuditEvent {
  id             String   @id @default(cuid())
  tourReviewId   String
  stopReviewId   String?  // null for tour-level events
  
  action         String   // generated | review_started | edited | approved | rejected | flagged | resolved | published
  actorId        String   // reviewer/admin/operator ID
  actorName      String   // human-readable name
  actorRole      String   // museum_reviewer | museum_admin | operator
  
  details        String?  @db.Text // JSON: diff, reason, flag_category, etc.
  contentHash    String?  // SHA-256 of content at this point
  
  createdAt      DateTime @default(now())
  
  tourReview     TourReview @relation(fields: [tourReviewId], references: [id])
  
  @@index([tourReviewId])
  @@index([actorId])
  @@index([createdAt])
}

// Museum staff accounts
model MuseumStaff {
  id         String   @id @default(cuid())
  museumId   String
  email      String   @unique
  name       String
  role       String   // museum_reviewer | museum_admin
  isActive   Boolean  @default(true)
  createdAt  DateTime @default(now())
  
  museum     Museum   @relation(fields: [museumId], references: [id])
  
  @@index([museumId])
}
```

### 6F. API Endpoints (Minimal)

| Endpoint | Method | Purpose | Auth |
|----------|--------|---------|------|
| `POST /api/review/tour/generate` | POST | Generate tour content for review (creates DRAFT) | Operator |
| `GET /api/review/museum/:id/tours` | GET | List tours with review status | Reviewer, Admin |
| `GET /api/review/tour/:id` | GET | Get full tour with all stops for review | Reviewer, Admin |
| `PATCH /api/review/tour/:id/stop/:stopId` | PATCH | Edit stop content (creates new version) | Reviewer, Admin |
| `POST /api/review/tour/:id/stop/:stopId/approve` | POST | Approve a stop | Reviewer, Admin |
| `POST /api/review/tour/:id/stop/:stopId/reject` | POST | Reject a stop (with reason) | Reviewer, Admin |
| `POST /api/review/tour/:id/stop/:stopId/flag` | POST | Flag a stop (with category + note) | Reviewer, Admin |
| `POST /api/review/tour/:id/publish` | POST | Publish approved tour | Admin only |
| `GET /api/review/museum/:id/audit` | GET | Get audit trail | Admin, Operator |
| `GET /api/review/museum/:id/scans` | GET | List scannable artifacts for review | Reviewer, Admin |
| `PATCH /api/review/museum/:id/scan/:scanId` | PATCH | Edit scan template content | Reviewer, Admin |

---

## 7. Hard Fail Validation

The fundamental architectural question: **Can AI content reach visitors without museum approval?**

### 7A. Content Flow — BEFORE Review Portal

```
museum-data.ts → generator → spoken-script.ts → TTS → VISITOR
                                                       ↑
                                              NO GATE. Hard Fail.
```

### 7B. Content Flow — AFTER Review Portal (v1 Pilot)

```
museum-data.ts → generator → DRAFT
                                ↓
                          Museum Reviewer reviews
                                ↓
                          APPROVED (by named person)
                                ↓
                          Museum Admin publishes
                                ↓
                          PUBLISHED → TTS → VISITOR
                                             ↑
                                    GATED. Hard Fail resolved.
```

### 7C. Architectural Enforcement

The gate is not advisory. It is **structural**:

| Rule | Enforcement |
|------|------------|
| Tour content cannot be served to visitors unless `TourReview.status === "published"` | Runtime check in tour generation API. If tour has no published review, the `partial` tier disclaimer is shown and tour is blocked from pilot-mode delivery. |
| Published content is served from the review database, not from live generation | Pilot museums serve reviewed content from `StopReview.narrationText`, not from `generateRichTourContent()` output. |
| Any regeneration resets status to DRAFT | If museum data changes or content is regenerated, the review cycle restarts. No auto-re-publish. |
| Audit trail proves who approved what | Every published piece of content has a named human approver and a content hash. |

### 7D. What About Non-Pilot Museums?

For museums NOT in an institutional pilot (consumer mode):
- Content is still AI-generated without review
- The AI disclaimer (Invariant 2) makes clear this is an AI guide, not the museum
- The `curated` or `general` credibility tier honestly states the source
- No claim of museum endorsement (Invariant 5)
- This is acceptable because the product is not speaking AS the museum

The review portal is required **only when the museum's name and institutional authority are associated with the content** — i.e., institutional pilots.

---

## 8. Pilot Readiness Checklist

### 8A. Before First Institutional Pilot Can Launch

| # | Requirement | Status | Blocking? |
|---|------------|--------|-----------|
| 1 | Review portal web app deployed and accessible | NOT STARTED | **YES** |
| 2 | Museum Admin account created for pilot museum | NOT STARTED | **YES** |
| 3 | At least 1 Museum Reviewer account created | NOT STARTED | **YES** |
| 4 | Tour content generated and placed in DRAFT status | NOT STARTED | **YES** |
| 5 | Museum reviewer reviews and approves all tour stops | NOT STARTED | **YES** |
| 6 | Museum admin publishes approved tour | NOT STARTED | **YES** |
| 7 | Pilot-mode runtime enforces `published` status check | NOT STARTED | **YES** |
| 8 | Audit trail captures all review actions | NOT STARTED | **YES** |
| 9 | Museum admin can export audit trail | NOT STARTED | **YES** |
| 10 | Scan templates reviewed and approved | NOT STARTED | **YES** |
| 11 | Sensitivity language reviewed in context of museum's objects | NOT STARTED | **YES** |
| 12 | AI disclaimer wording shown to museum partner for awareness (not per-museum review — template) | NOT STARTED | YES (but one-time, not per-tour) |
| 13 | Museum admin can view what visitors will hear (preview mode) | NOT STARTED | **YES** |
| 14 | MuseStream operator can regenerate content if reviewer rejects | NOT STARTED | **YES** |

### 8B. Per-Museum Onboarding Checklist

For each new pilot museum:

| Step | Action | Owner |
|------|--------|-------|
| 1 | Create Museum Admin account | MuseStream operator |
| 2 | Museum Admin creates Reviewer account(s) | Museum Admin |
| 3 | MuseStream operator generates tour content → DRAFT | Operator |
| 4 | Museum Reviewer(s) review all stops | Museum Reviewer |
| 5 | Museum Reviewer flags or rejects any problematic content | Museum Reviewer |
| 6 | MuseStream operator regenerates rejected content | Operator |
| 7 | Museum Reviewer re-reviews regenerated content | Museum Reviewer |
| 8 | All stops approved → Museum Admin publishes | Museum Admin |
| 9 | Museum Admin confirms audit trail is complete | Museum Admin |
| 10 | Tour goes live for visitors at this museum | System (auto, after publish) |

### 8C. Ongoing Operations (Post-Launch)

| Trigger | What Happens |
|---------|-------------|
| Museum data updated (e.g., gallery closed, artwork moved) | Tour regenerated → status reset to DRAFT → re-review cycle |
| Museum reviewer requests content change | MuseStream operator regenerates specific stops → targeted re-review |
| Visitor reports factual error (via feedback) | MuseStream operator creates flag in review portal → reviewer investigates |
| Quarterly review reminder | System sends reminder to Museum Admin to spot-check published content |

---

## 9. Summary

### What We're Building for v1 Pilots

A web-based review portal where museum staff see everything the AI would say about their collection, can approve, reject, edit, or flag each piece, and must explicitly publish before any visitor hears it. Every action is logged with the reviewer's name and timestamp.

### What We're NOT Building for v1 Pilots

Multi-reviewer routing, community consultation tracking, auto-flag rules, approved phrasing libraries, museum-authored mode, hybrid mode, terminology databases, repatriation tracking, decolonization layers, exhibit status toggles, audience variant review, dynamic Q&A review, or CMS integration.

### The One-Line Contract

**No AI-generated content about a pilot museum's collection reaches visitors without a named museum staff member having approved it in writing.**

This contract is enforced architecturally (runtime `published` status check), not by policy. The review portal is not optional for institutional pilots. It is the prerequisite.

### Hard Fail Check

| Condition | Status |
|-----------|--------|
| Any design that allows AI content to ship as museum voice without approval | **PASSED** — Pilot-mode runtime requires `TourReview.status === "published"`. Published requires Museum Admin action. Museum Admin action requires named-person audit trail. No auto-publish path exists. No MuseStream operator can approve on behalf of museum. |
