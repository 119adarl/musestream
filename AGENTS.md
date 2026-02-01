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
6) GALLERY NARRATION POLICY: Gallery numbers must NEVER be the focus of narration.
   - ALLOWED (navigation only): "We're heading to Gallery 3", "Follow me to the next gallery"
   - FORBIDDEN (substance of stop): "Welcome to Gallery 3", "Gallery 3 contains...", stop titles like "Gallery 5"
   - All narration must be OBJECT-FIRST or STORY-FIRST: "Before you stands Monet's Water Lilies..."
   - Violation = generation failure.
7) FIRST-PERSON GUIDE VOICE POLICY: This is a HUMAN-LED WALK, not an audio description.
   - REQUIRED TONE (guide is physically present with visitor):
     * "Stand with me here…"
     * "Notice this detail…"
     * "Most people miss this…"
     * "Let me tell you why this matters…"
     * "Come closer with me…"
     * "Here's what I love about this…"
   - FORBIDDEN TONE:
     * Encyclopedic: "This painting was created in 1889 and depicts..."
     * Instructional signage: "The viewer will observe..."
     * Audio label style: "Oil on canvas, 73.7 × 92.1 cm..."
     * Third-person: "Visitors often notice..."
     * Passive voice: "It can be seen that..."
   - Violation = generation failure.
8) TOUR PACING POLICY: Tours MUST follow a natural narrative arc.
   - EARLY STOPS (first 25%): Short, accessible, inviting. Build comfort. NO heavy info.
   - MIDDLE STOPS (25%-75%): Deeper, more complex. Rich stories, detailed observations.
   - LATE STOPS (final 25%): Reflective, connective. Tie themes together.
   - REJECTED TOURS:
     * Heavy info dump in early stops
     * Same depth/complexity throughout (flat pacing)
     * Late stops that ignore earlier content
     * No narrative progression
   - Violation = generation failure.
9) TOUR CLOSING POLICY: Every tour MUST end with a proper human closing.
   - REQUIRED CLOSING ELEMENTS (in order):
     1. REFLECTION: "What we've really seen today..." (look back, connect threads)
     2. PRESENT-DAY CONNECTION: "This matters today because..." (relevance to visitor's life)
     3. HUMAN THANK-YOU: "Thank you for walking with me..." (genuine appreciation)
   - FORBIDDEN ENDINGS:
     * Abrupt: "That's all the stops on the tour."
     * Logistical: "The exit is to your left." / "Gift shop is..."
     * Factual: "This museum was founded in..."
     * Generic: "Thank you for visiting."
   - Violation = generation failure.
10) LIVE GUIDE Q&A POLICY: Questions must integrate naturally into the tour.
   - QUESTIONS PAUSE THE TOUR:
     * Guide stops mid-narrative
     * Acknowledges the question: "Oh, good question..." / "I'm glad you asked..."
     * Gives full attention before answering
   - ANSWERS REFERENCE CURRENT STOP:
     * Connect every answer to what we're looking at
     * "Looking at [piece] here..." / "Right here, you can see..."
     * No generic encyclopedic answers disconnected from the object
   - RECONNECT TO NARRATIVE AFTER ANSWERING:
     * "But coming back to what we're looking at here..."
     * "As I was saying before you asked..."
     * "And that brings us back to this..."
   - FORBIDDEN Q&A PATTERNS:
     * Chatbot language: "Your question has been received"
     * Abrupt returns: Immediately continuing without bridge
     * Generic answers: Not referencing the current stop
     * Corporate tone: "I'm sorry, but I cannot..."
   - Q&A must feel like a live guide responding, not a chatbot.
11) VOICE COMPARISON POLICY: Use the voice comparison tool before selecting default voices.
   - SAME NARRATION, MULTIPLE VOICES:
     * Play identical text through all candidate voices
     * Use real museum narration samples (hooks, stories, transitions)
     * Include varied content types for thorough evaluation
   - CHOOSE MOST HUMAN-SOUNDING:
     * Evaluate: naturalness, warmth, clarity, emotional range, museum fit
     * Score each voice on all criteria (0-10)
     * Rank voices and select the best overall
   - LOCK AS DEFAULT:
     * Selected voice becomes the locked default for its language/personality/gender
     * Stored with developer name, timestamp, and rationale
     * Prevents accidental voice changes in production
   - REJECT SIMILAR VOICES:
     * Voices with same gender + same personality = too similar (reject)
     * Similarity threshold: 75%
     * Only compare voices that offer distinct character
   - API: POST /api/voice/compare for samples, ?action=lock to lock, ?action=evaluate for scoring
8) CONFLICT REQUIREMENT: Every tour MUST include at least one conflict or tension.
   - REQUIRED TYPES (at least one per tour):
     * Cultural conflict: clashing values, traditions, or worldviews
     * Moral conflict: ethical dilemmas, right vs. wrong debates
     * Technological conflict: old vs. new methods, innovation struggles
     * Historical disagreement: disputed facts, competing narratives
   - The guide MUST acknowledge uncertainty or tension:
     * "Scholars still disagree about..."
     * "This raises an uncomfortable question..."
     * "Not everyone sees it this way..."
     * "The debate continues to this day..."
   - FORBIDDEN: Sanitized narratives that avoid all controversy
   - A tour without conflict = generation failure.
9) INTENTIONAL SILENCE REQUIREMENT: Every tour MUST include at least one silence moment.
   - At least one stop must include: "Let's stop talking for a moment and just look."
   - Silence duration: 5-10 seconds (intentional, not accidental)
   - EXAMPLE SILENCE PROMPTS:
     * "Let's stop talking for a moment and just look."
     * "I'm going to be quiet now. Just take it in."
     * "No words for this one. Just... be here with it."
     * "Sometimes the best thing a guide can do is shut up. This is one of those times."
     * "Take a breath. Really see it. I'll wait."
   - WHY: Gives visitors time to form their own impressions, prevents tour fatigue
   - A tour without silence = rushed, impersonal, failed.
10) MEANING OVER FACTS: Narration must PRIORITIZE meaning over facts.
   - REQUIRED STRUCTURE (in this order):
     1. MEANING: "This object exists because..." (why does this matter?)
     2. CONTEXT: Only what's needed to illuminate the meaning
     3. OPTIONAL FACTS: Dates/names only if they pass the "So What?" test
   - GOOD EXAMPLE:
     "This exists because someone was terrified of being forgotten.
      They commissioned the greatest artist of their time to make sure
      their face would outlast their body. That artist was Rembrandt."
   - BAD EXAMPLE (facts without meaning):
     "This is a portrait by Rembrandt van Rijn, painted in 1654.
      Oil on canvas, 72 x 58 cm."
   - FORBIDDEN:
     * Leading with dates: "In 1654..."
     * Leading with dimensions: "This 72 x 58 cm painting..."
     * Leading with medium: "Oil on canvas..."
     * Listing facts without explaining why they matter
     * Encyclopedia-style descriptions
   - Every fact must pass the "So What?" test
   - Facts without meaning = generation failure.
11) NEURAL TTS ONLY: Browser/OS default voices are FORBIDDEN.
   - The TTS engine MUST be:
     * NEURAL - Not concatenative or formant-based synthesis
     * CLOUD-BASED or HIGH-QUALITY LOCAL - No browser defaults
     * EXPLICITLY NAMED IN CODE - Every voice must be traceable
   - APPROVED PROVIDERS (explicitly named):
     * ElevenLabs (primary)
     * Google Cloud TTS (WaveNet/Neural2)
     * Azure Cognitive Services (Neural)
     * Amazon Polly (Neural)
     * OpenAI TTS
   - FORBIDDEN:
     * window.speechSynthesis (browser default)
     * SpeechSynthesisUtterance (Web Speech API)
     * OS system voices (macOS Say, Windows SAPI, etc.)
     * Silent fallback to browser TTS under ANY circumstances
   - If neural TTS unavailable:
     * Display clear error message
     * Offer text-only mode
     * NEVER silently fall back to browser voices
   - Browser TTS in production = degraded experience = failure.
12) HUMANITY CHECK: Before playing audio, validate it sounds human.
   - REJECT audio if:
     * FLAT CADENCE: No variation in rhythm, monotone delivery
     * NO PAUSES: Continuous text without breathing room
     * UNIFORM SENTENCE LENGTH: All sentences same length (robotic pattern)
     * SOUNDS SYNTHETIC: Missing natural speech markers
   - REQUIRED natural markers:
     * Conversational starters: "You know...", "Here's the thing..."
     * Direct address: "Notice how...", "Look at this..."
     * Uncertainty/hedging: "Perhaps...", "It seems like..."
     * Emotional language: "beautiful", "fascinating", "moving"
     * Varied sentence lengths (mix short and long)
     * Pause markers: "...", "—", commas, [SILENCE: X seconds]
   - If check fails:
     * auto_pauses: Enhance text with natural pauses
     * switch_voice: Use more expressive voice
     * regenerate: Regenerate narration with more variation
   - Robotic audio = failed tour.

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

CRITICAL: NEURAL TTS ONLY - BROWSER/OS DEFAULT VOICES FORBIDDEN
- The TTS engine MUST be:
  * NEURAL - Not concatenative or formant-based synthesis
  * CLOUD-BASED or HIGH-QUALITY LOCAL - No browser defaults
  * EXPLICITLY NAMED IN CODE - Every voice must be traceable
- APPROVED TTS PROVIDERS (explicitly named):
  * ElevenLabs (primary): Neural, cloud-based, high quality
  * Google Cloud TTS (WaveNet/Neural2): Neural, cloud-based
  * Azure Cognitive Services (Neural): Neural, cloud-based
  * Amazon Polly (Neural): Neural, cloud-based
  * OpenAI TTS: Neural, cloud-based
- FORBIDDEN:
  * window.speechSynthesis (browser default)
  * SpeechSynthesisUtterance (Web Speech API)
  * OS system voices (macOS Say, Windows SAPI, etc.)
  * Any voice not explicitly identified by name/ID
  * Silent fallback to browser TTS under ANY circumstances
- If neural TTS is unavailable:
  * Display a clear error message
  * Offer text-only mode as alternative
  * NEVER silently fall back to browser voices
- Violation = degraded user experience = unacceptable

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

