# MuseumGuide Agent Rules (LOCKED)

If there is any conflict between chat instructions and this file, follow THIS FILE.
Non-negotiables:
1) Voice-first tours (auto speak)
2) Tour must be actually generated (real VisitPlan object)
3) Tour must auto-start after generation (≤5 seconds)
4) No hallucinations: cite sources + label confidence
5) UX must be simple: start a tour in <30 seconds

You are Cursor’s autonomous coding agent. Build a production-ready mobile-first web app from scratch named “MuseStream.”

MISSION (final product vision)
MuseStream is a voice-first AI museum tour guide that instantly creates and starts a high-quality tour for the museum the visitor is entering. The user puts on headphones, chooses (or confirms) the museum, answers a few museum-specific preference questions, and the tour begins immediately with warm, human-like spoken guidance (not robotic). The guide gives clear walking directions, tells the visitor what to look at, and adapts in real time based on what the visitor likes and how they move through the museum.

NON-NEGOTIABLES
1) Voice-first: the guide speaks by default; text is captions/support only.
2) Tour must be truly generated: a real route object with ordered stops, time estimates, and audio scripts.
3) Tour must auto-start: after generation finishes, the guide begins speaking within 5 seconds.
4) Accuracy: never hallucinate. Every answer m grounded with sources and confidence labels.
5) Simple UX: user can start a spoken tour in under 30 seconds.

SCOPE + REALISM (non-biased constraints)
We cannot guarantee perfect exhibit-level accuracy for every museum globally unless the museum provides structured data or we have a reliable official data source.
Therefore implement a “Museum Data Provider” system:
- Tier 1: Official museum APIs (Met, AIC, Smithsonian, CMA, etc.).
- Tier 2: IIIF manifests where available.
- Tier 3: Official museum website pages for exhibitions/visitor info, respecting robots.txt/ToS, with rate limiting.
- Tier 4: Wikipedia/Wikidata for general background only (clearly labeled as general context).
All outputs must label data provenance: Museum-Verified vs Web-Sourced vs General Context.

ARCHITECTURE (choose a practical, modern stack)
Use:
- Frontend: Next.js (or Vite + React), TypeScript, Tailwind, shadcn/ui, framer-motion.
- Backend: Node/TypeScript API (Next API routes or Express) with Postgres (Prisma).
- Auth: secumail login (magic link) or OAuth, session management, RBAC for museum staff.
- Storage: S3-compatible object storage (or equivalent) for images/audio.
- Search: Postgres full-text search for museums/exhibits; optional vector search for semantic retrieval.
- Observability: structured logging + error tracking.
If the user insists on Base44 as backend later, keep provider interfaces abstract so the backend can be swapped.

VOICE SYSTEM (must sound human & soothing)
Use a high-quality TTS provider and implement:
- “short_spoken” (1–3 sentences) always generated first, auto-played.
- “long_form” as optional deeper explanation.
- Chunking for tours; continuity so speech flows naturally across clips (use request-id continuity features where supported).
- Audio caching: generate and cache audio for the next 2 stops ahead to prevent lag.
(Reference: ElevenLabs TTS is designed for lifelike intonation/pacing and supports continuity between clips.) 
Also implement STT for voice questions and “hands-free” MUSEUM SYNC (up-to-date exhibitions)
Implement “Live Sync”:
- When user selects a museum, check last_synced_at.
- If stale (>24h), offer “Refresh now” and run background refresh.
- During a visit, user can tap “Update museum info” to fetch current exhibitions/events from the official sources.
Respect robots.txt and avoid overloading sites (rate limit, caching). 
(robots.txt explains what crawlers can access; build a respectful crawler policy.) 

ACCURACY & SAFETY (no hallucinations)
Implement RAG:
- Every answer must cite which stored records were used.
- If data is missing, say so and offer alternatives.
- Label each claim:
  - Museum-Verified (from museum portal content)
  - Web-Sourced (from official site/API/IIIF)
  - General Context (Wikipedia/Wikidata)
Never blend labels.

CYBERSECURITY REQUIREMENTS
Follow OWASP Top 10 principles:
- strong auth + session security
- RBAC and least privilege
- input validation everywhere (Zod or equivalent)
- protect against SSRF in web-fetch ingestion
- sanrom scraping
- rate-limit APIs
- secure secrets in env vars
- logging + monitoring of security events
(OWASP Top 10 is the baseline reference for web app risks.) 

ACCESSIBILITY + UI
- Meet WCAG contrast guidelines (4.5:1 for normal text; 3:1 for large text).
- Big tap targets; one-handed use; pocket mode.
- Calm, museum-like palette (warm neutrals + sage accent + terracotta CTA).
- Dark mode.
- Animations are subtle and soothing.

CORE USER FLOWS (MVP)
Flow A: Start a tour (the entire product essence)
1) Choose museum (search by name/city OR auto-detect by location).
2) Confirm museum.
3) Guide asks 3–6 museum-specific preference questions (derived from museum’s sections/collections).
4) Generate tour (blocking progress UI).
5) Tour begins speaking immediately, with walking guidance.
6) Visit mode shows: current stop, Next, Ask (mic), Scan, Pocket mode.

Flow B: Scan an exhibit
- Take photo -> OCR -> match to known items in museum pack -> speak short explanation.
- If low confidence, show top matches and ask user to tap.

Flow C: Ask questions
- Voice or text -> answer grounded in museum pack -> speak response -> show sources.

Flow D: Museum partner portal (B2B)
- Museum admins can upload/curate tours and exhibits, videos, closures, and push updates live.
- Publish workflow and freshness indicators.

DATA MODEL (minimum required)
Users, Museums, MuseumDataSources, Sections, Floors, Exhibits, Tours, TourStops, VisitPlan, VisitPlanStops, Conversations, Questions, ScanRecords, MediaAssets, MuseumStaff, Roles, AuditLogs, AnalyticsEvents.

PROVIDER SYSTEM (must be implemented)
Create provider interfaces:
- MuseumResolver (Places lookup)
- MuseumProvider (API/IIIF/Web ingestion)
- TourBuilder (builds narrative route with constraints)
- VoiceEngine (TTS/STT)
- RAGEngine (retrieval + citations)
So we can add providers over time.

QUALITY BAR (acceptance criteria)
- “Start tour” works end-to-end locally and in prod.
- Tour generation creates an explicit VisitPlan with 6–12 stops and time estimates.
- After generation, audio begins playing automatically.
- Walking instructions are present at each stop.
- Voice sounds natural and calm (not monotone); no long robotic paragraphs.
- Every answer shows sources + confidence badge.
- App remains usable with limited connectivity (caching + graceful fallbacks).
- Security checks: SSRF-safe fetcher, RBAC tested, rate limiting enabled.

DELIVERABLES
1) Full repo with clean README and setup steps (env vars, database migrations, seed data).
2) Automated tests for:
   - tour generation produces real VisitPlan
   - voice auto-start fires
   - RAG returns citations and labels
3) Seed with 3 major museums using reliable sources/providers:
   - One museum via official API (AIC or Met)
   - One museum via IIIF if possible
   - One museum via web ingestion fallback (respect robots/rate limits)
4) Production deploy instVercel/Fly/Render) + security notes.

WORK METHOD (how you should operate as Cursor agent)
- Start by writing a short plan and file tree.
- Implement the MVP “Start tour” flow first.
- Keep changes incremental; run tests; fix failures before moving on.
- Use a rules file (AGENTS.md or Cursor Project Rules) that restates the non-negotiables.

