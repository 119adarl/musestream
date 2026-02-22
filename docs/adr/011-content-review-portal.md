# ADR-011: Museum Staff Content Review Portal

**Status:** Accepted  
**Date:** 2026-02-10  
**Deciders:** Engineering team  
**Source reports:** `CONTENT_REVIEW_PORTAL_REPORT.md`, `EXPERT_PANEL_QA_REPORT.md`

## Context

The system generates spoken narration, factual claims, cultural sensitivity framing, Q&A answers, and walking directions — all of which visitors hear as authoritative museum information. Without institutional review, AI-generated content could misrepresent a museum's voice, contain errors that damage the museum's reputation, or frame sensitive objects inappropriately.

## Decision

**All visitor-facing content must be reviewable and approvable by museum staff before reaching visitors.** A content review portal provides a multi-stage approval workflow.

Content lifecycle: `draft` → `submitted` → `in_review` → `approved` | `rejected` → `published`.

10 content surfaces ranked by review criticality:
1. **Tour stop narration** (what visitors hear) — CRITICAL
2. **Factual claims** (dates, names, attributions) — CRITICAL
3. **Cultural sensitivity framing** — CRITICAL
4. **Q&A responses** — HIGH
5. **Human stories** (emotional narratives) — HIGH
6. Walking directions, audience adaptations, credibility intro — MEDIUM
7. Quality gate parameters, provenance scores — LOW

The database model (`ContentApproval`) tracks submitter, reviewer, publisher, version history, structured diffs, and rejection reasons.

## Consequences

**Positive:**
- Museums maintain editorial control over what visitors hear in their name.
- Builds institutional trust necessary for B2B partnerships.
- Creates audit trail for compliance and accountability.
- Prevents the system from speaking for the museum without approval.

**Negative:**
- Adds latency between content generation and visitor availability.
- Requires museum staff engagement — passive museums won't review content.
- Portal development and maintenance cost.
- Cold-start museums have no reviewer — need a default "unreviewed" experience tier.
