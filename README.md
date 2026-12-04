# MuseStream

A voice-first museum tour guide: pick a museum, answer a few questions, and a spoken tour with walking directions starts playing. Narration and Q&A are assembled from museum collection data with source and confidence labels, not written by a language model at runtime.

This is a personal project by [Adar Leibovitch](https://github.com/119adarl). It is a work in progress; the [Status and limits](#status-and-limits) section says what works, what is broken and what is only scaffolding.

## What it does

- **Builds a tour.** `POST /api/tour/generate` turns a museum ID and preferences (duration, vibe, interests, language) into a `VisitPlan`: ordered stops, time estimates, walking directions and a spoken script per stop.
- **Speaks it.** Scripts go through an SSML builder and a text-to-speech provider chain (ElevenLabs, HuggingFace, Edge TTS) with Redis and S3/R2 caching. If every provider fails, the tour falls back to text.
- **Answers questions.** `POST /api/qa` answers from the current stop's object record and the museum record, cites the sources it used, and says so when the data does not cover the question.
- **Scans labels.** `POST /api/scan` runs Tesseract OCR on a photo of a wall label and matches the text against tour stops, the database and museum APIs.
- **Supports groups.** A host creates a room with a join code; participants follow along over a Server-Sent Events stream backed by Redis.
- **Has the product plumbing.** Accounts (NextAuth v5, Argon2id, TOTP), Stripe subscriptions with usage limits, rate limiting, content moderation, an admin dashboard and an offline cache (service worker + IndexedDB).

## Architecture

```
  Browser (Next.js App Router pages: /start, /visit, /quick, /group, /scan)
        |
        v
  API route handlers (src/app/api, 77 route files)
    rate limit -> input validation -> auth / billing guards
        |
        +-- tour/generate ----> providers (museum APIs, DB, static data)
        |                       -> planner + scriptwriter (templates)
        |                       -> grounding + quality gate
        |                       -> fallback: degraded or template tour
        +-- qa ---------------> grounded-qa (intent rules + templates + sources)
        +-- voice/tts --------> tier router -> ElevenLabs | HuggingFace | Edge TTS
        +-- scan -------------> Tesseract OCR -> text match
        +-- group, billing, auth, admin, cron, webhooks, moderation
        |
        v
  Postgres (Prisma, 40 models)   Redis (ioredis; in-memory fallback)   S3/R2 (audio)
```

Longer write-ups: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the 14 decision records in [docs/adr/](docs/adr/README.md).

## How the "AI" parts work

The main design decision is [ADR-001](docs/adr/001-no-llm-at-runtime.md): narration and Q&A do not call a language model. The reasoning is that a museum guide that invents a date or an attribution is worse than one that says less. What exists instead:

**Tour generation** (`src/app/api/tour/generate/route.ts`, `src/lib/planner/`, `src/lib/scriptwriter/`, `src/lib/tour-scriptwriter.ts`)
- Museum data comes from collection APIs (Art Institute of Chicago, the Met, Rijksmuseum, Smithsonian, Harvard, Cleveland, V&A, IIIF), from the database, or from hand-curated static data. A fallback provider tries Wikipedia and a scraper for museums with no API.
- Stops are chosen and ordered by a planner (narrative arc, walking order, visitor interests). Scripts are assembled from template pools filled with fields from the object record. Phrase selection in the scriptwriter uses `Math.random`, so two runs on the same input can differ in wording but not in facts.
- Generation refuses to run below a data threshold (`assertSufficientData` in `src/lib/invariants.ts`: at least 5 exhibits and 1 gallery).

**Grounding** (`src/lib/grounding/`)
- `claim-verifier.ts` splits a finished script into claims, classifies each (factual, opinion, observation, and so on), checks factual ones against a per-artwork fact registry, and rejects a script with more than 2 ungrounded factual claims.
- `hallucination-traps.ts` holds 8 trap prompts (fictional artwork, wrong attribution, fabricated quote, wrong date, and others) with patterns for a safe response and for a fabricated one. They run in the test suite.
- `uncertainty-language.ts` supplies hedged phrasing when confidence is low.

**Quality gate and fallbacks** (`src/lib/tour-quality-gate.ts`, `src/lib/tour-generation/resilience.ts`)
- The gate scores a generated tour against rules from [AGENTS.md](AGENTS.md): first-person guide voice, no "Gallery 3" as the subject of a stop, a pacing arc, at least one point of tension, a silence moment, a real closing.
- Three failure codes block the tour outright (`MODERATION_BLOCK`, `MISSING_PROVENANCE`, `INSUFFICIENT_STOPS`). Other failures serve a "degraded" tour with explicit labels, and upstream failures fall back to stale cache or a clearly labelled template tour.

**Provenance** (`src/lib/provenance/`, `src/types/tour.ts`)
- Each stop carries a provenance label, its sources and a confidence value. Source types are ranked (museum official, public API, encyclopedia, general knowledge, AI inference, ...). An invariant caps the reliability score of anything tagged `ai_inference` at 25 out of 100.
- The guide's wording changes with confidence (`language-adaptation.ts`).

**Q&A** (`src/app/api/qa/route.ts`, `src/lib/grounded-qa.ts`, `src/lib/live-guide-qa.ts`)
- A question is classified with keyword and pattern rules, answered from the current stop's object data and the museum record, and returned with source citations. Template choice is seeded by the question and object title, so the same question gives the same answer. If the data does not cover it, the answer says so and points to museum staff. The reply is wrapped in "live guide" phrasing: acknowledge, answer, return to the stop.
- The trade-off is real: questions outside the predefined categories get a generic answer.

**Text-to-speech** (`src/lib/tts/`)
- `tier-router.ts` picks a provider chain by subscription tier and checks the Redis cache first. `provider-health.ts` keeps a circuit breaker, a timeout budget and rolling latency per provider.
- `ssml-builder.ts`, `pronunciation-dictionary.ts` and `longform-chunking.ts` prepare the text; `humanity-check.ts` rejects scripts with uniform sentence length or no pauses before synthesis.
- A per-IP daily character budget guards the paid providers (`checkTTSCharBudget` in `src/lib/rate-limit.ts`).

**Enforcement** (`tests/invariants.test.ts`, `src/lib/invariants.ts`)
- A test scans `src/` for LLM SDK imports and direct `fetch` calls to LLM APIs and fails if it finds one. Runtime assertions throw `InvariantViolationError` on things like generating below the data threshold.

**PII scrubbing** (`src/lib/observability/sentry.ts`, `src/lib/planner/observability-quality-telemetry.ts`)
- Sentry events pass through a `beforeSend` hook that strips emails, auth headers and sensitive query parameters. `sendDefaultPii` is off and session replay is disabled. Free-text moderation reports are scrubbed before storage.

**Where a model is involved**
- TTS voices are neural models (ElevenLabs, HuggingFace, Edge).
- `src/app/api/scan/route.ts` contains an optional call to the OpenAI vision API (`gpt-4o`) that runs only when the request passes `useVision=true` and `OPENAI_API_KEY` is set. This contradicts ADR-001 and ADR-006 and slips past the invariant test because the URL is built from constants. It is off by default; the key is not in `.env.example`.
- `src/lib/accessibility/audio-descriptions.ts` builds a prompt for a vision model but does not send it anywhere.

## Stack

| Layer | Technology |
|---|---|
| Web | Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4 |
| Data | PostgreSQL via Prisma 7 (40 models, 8 migrations), PgBouncer config |
| Cache and realtime | Redis via ioredis (rate limits, TTS cache, group rooms, webhook ledger), with in-memory fallbacks |
| Auth | NextAuth v5 beta (Google, Apple, credentials), Argon2id, TOTP (otpauth) |
| Billing | Stripe (checkout, portal, webhooks with an idempotency ledger and dead-letter queue) |
| Speech | ElevenLabs, HuggingFace, Edge TTS (msedge-tts); audio cached in Redis and S3/R2 |
| OCR | Tesseract.js |
| Offline | Workbox service worker, Dexie (IndexedDB) |
| Observability | Sentry, PostHog, PagerDuty client, Prometheus-format metrics endpoint |
| Tests and CI | Vitest, ESLint, GitHub Actions |

## Run it locally

Requires Node.js 20+ and Docker (or your own PostgreSQL 15+). Redis is optional.

```bash
npm ci --legacy-peer-deps

# Postgres with the credentials from docker-compose.yml
docker compose up -d postgres
cp .env.example .env.local
# In .env.local set:
#   DATABASE_URL="postgresql://musestream:musestream_dev@localhost:5432/musestream"
#   AUTH_SECRET="<output of: openssl rand -base64 32>"

export DATABASE_URL="postgresql://musestream:musestream_dev@localhost:5432/musestream"
npx prisma generate
npx prisma migrate deploy
npm run db:seed          # Art Institute of Chicago, the Met, Rijksmuseum

npm run dev              # http://localhost:3000
```

Stripe, email, ElevenLabs, S3/R2, Sentry and PostHog are all optional; each is disabled or replaced by a local fallback when its variable is unset. [docs/ENV_VARS.md](docs/ENV_VARS.md) lists every variable.

## Tests

```bash
npx prisma generate
npm test                 # vitest run
```

Current result on `main`: **3,368 tests in 129 files; 3,361 pass and 7 fail** (about 2.5 minutes, no database or network needed; Prisma is mocked in `tests/setup.ts`). The 7 failures are in `museum-search`, `post-tour-engagement`, `security-audit`, `silence-moment` and `text-only-transparency`. The security-audit failure is the project's own route audit reporting 7 HIGH findings, including `/api/partner/contract` missing a standard auth guard.

Ten more test files are excluded in `vitest.config.ts` because the modules they target do not exist yet, and `tests/e2e/` is excluded from the default run.

`npm run lint` and `npx tsc --noEmit` both run and both currently fail; see below.

## Project layout

```
src/app/            Next.js pages and 77 API route handlers
src/lib/            Domain code: planner, scriptwriter, grounding, provenance,
                    tts, qa, auth, billing, group, offline, security, observability
src/components/     React components (shadcn/ui base)
src/hooks/          Client state, including the tour state machine (use-tour.ts)
prisma/             Schema, migrations, seed
tests/              Vitest suites (139 files)
scripts/            Gates (tts, security audit, perf budget), ingestion, DB health,
                    and many one-off "optimizer" analysis scripts
docs/               Architecture, env vars, runbook, ADRs; docs/archive holds old reports
.github/workflows/  CI

simulations/        21 standalone Python scripts (agent_dNN_engine.py). Each simulates
                    one proposed backend component with synthetic data and prints
                    pass/fail checks. Standard library only: python3 simulations/agent_d1_engine.py
src/*.py, src/api, src/db, src/orchestrator, src/migrations
                    More of the same Python prototype (event bus, SQLite persistence).
                    Not used by the Next.js app.
infra/              Docker, Kubernetes, Prometheus and Grafana files for that Python
                    prototype, plus Postgres/PgBouncer config used by docker-compose.yml
mobile-app/, native/, partner-dashboard/
                    Separate React Native / Expo / React scaffolds with their own
                    package.json. Not installed, built or tested from the root.
checks/, checkly.config.ts
                    Checkly synthetic-monitoring definitions (not wired up)
```

## Status and limits

- **Not deployed.** There is no hosted instance linked from this repository. `vercel.json` only declares one cron route.
- **Type check fails.** `npx tsc --noEmit` reports 977 errors: 856 in `src/` and the rest in `mobile-app/`, `partner-dashboard/` and `checkly.config.ts`, whose dependencies are not installed at the root. `next build` has not been verified and is expected to fail on these.
- **Lint fails.** `npm run lint` reports 734 errors and 2,182 warnings; 537 of the errors are `no-explicit-any`.
- **A merge damaged the tour route.** The last merge commit truncated `src/app/api/tour/generate/route.ts` mid-file. About 465 lines (quality-gate call, persistence, session creation) were restored verbatim from a parent commit so the file parses again. That splice has not been exercised against a database.
- **Edge middleware is switched off.** The RBAC middleware is checked in as `src/middleware.ts.bak`, so it does not run. Authorization currently relies on the per-route guards in `src/lib/auth/route-guards.ts`, and `.env.example` sets `MIDDLEWARE_MODE="passthrough"`.
- **CI.** On push, the workflow runs lint, type check and unit tests; with the failures above it will be red. The tour-generation, e2e, build and database jobs are manual-only (`workflow_dispatch`) because they cannot pass yet: one calls an npm script that does not exist and one matches no test files.
- **Integrations are untested against live services.** Stripe, ElevenLabs, HuggingFace, S3/R2, Resend, PostHog and PagerDuty code paths exist and are unit-tested with mocks; none has been run against a real account from this repository.
- **Group tours use SSE, not WebSocket**, despite the `/ws` route name.
- **Languages.** Eight language codes are declared (en, es, he, fr, de, zh, ja, ar); many template sets only cover a few of them and fall back to English.
- **Python prototype and infra are not runnable as a system.** The `infra/docker` images reference a `requirements.txt` and a `src.worker.main` module that are not in the repository. The simulation scripts themselves run and pass their own checks.
- **Several npm scripts are stale.** Many `test:*` entries in `package.json` run a Vitest file through `tsx`, which does not work; use `npm test` or `npx vitest run tests/<file>`.
- **Much of `src/lib` is breadth, not depth.** Modules such as `growth-os`, `gtm` and `strategy` are typed planning data and calculators with tests; nothing under `src/app` or `src/components` imports them.

## Contact

[github.com/119adarl](https://github.com/119adarl)

## Copyright

Copyright (c) 2026 Adar Leibovitch. All rights reserved. Source is published for review; no license is granted.
