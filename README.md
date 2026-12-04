# MuseStream

[![CI](https://github.com/119adarl/musestream/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/119adarl/musestream/actions/workflows/ci.yml)

A voice-first museum tour guide: pick a museum, answer a few questions, and a spoken tour with walking directions starts playing. Narration and Q&A are assembled from museum collection data with source and confidence labels, not written by a language model at runtime.

This is a personal project by [Adar Leibovitch](https://github.com/119adarl). It is a work in progress; the [Status and limits](#status-and-limits) section says what works, what is broken and what is only scaffolding.

**How this was built.** Largely by directing AI coding agents under written plans over about six weeks in early 2026, followed by a clean-up pass in December 2026 that made the type check, lint, tests and build pass and removed what was dead. The product rules the agents worked to are in [AGENTS.md](AGENTS.md), and the design decisions are in [docs/adr/](docs/adr/README.md). [Status and limits](#status-and-limits) says what has not been verified.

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
- Scanning is OCR-only, as ADR-006 says. An earlier opt-in call to a hosted vision model in `src/app/api/scan/route.ts` contradicted ADR-001 and ADR-006 and has been removed.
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

Current result: **3,382 tests in 130 files, all passing** (about 2.5 minutes, no database or network needed; Prisma is mocked in `tests/setup.ts`). One of them, `tests/security-audit.test.ts`, is the project's own route audit: it inventories all 77 API routes and currently reports 0 critical and 0 high findings.

CI runs the same suite with coverage (`npm run test:ci:coverage`). Measured over `src/lib` and `src/app/api`: 34.7% of lines, 37.4% of functions, 30.1% of branches. The thresholds in `vitest.config.ts` and the per-directory check in the workflow (`src/lib/tts` 28.1%, `src/app/api/tour` 41.6%) are set just under these numbers as a floor; the original 50% targets were never met.

How the count is made up: 73 of the 141 test files are script-style harnesses, a list of hand-rolled assertions wrapped in a single `it("passes all assertions")`, so each of those files counts as one test however many assertions it makes, and one failing assertion fails the whole file. In the default run, 63 such files contribute 63 of the 3,382 tests; the other 67 files, written as ordinary Vitest cases, contribute 3,319.

Ten more test files are excluded in `vitest.config.ts` because the modules they target do not exist yet, and `tests/e2e/` is excluded from the default run.

The other checks CI runs:

```bash
npx tsc --noEmit         # 0 errors
npm run lint             # 0 errors (warnings remain; see Status and limits)
npm run build:skip-gate  # next build; needs only the three variables below
```

`next build` needs `DATABASE_URL`, `AUTH_SECRET` and `NEXTAUTH_URL` to be set but does not connect to anything that must exist: with no database reachable, the museum pages log the Prisma connection error and are built from the static museum list.

## Project layout

```
src/app/            Next.js pages and 77 API route handlers
src/lib/            Domain code: planner, scriptwriter, grounding, provenance,
                    tts, qa, auth, billing, group, offline, security, observability
src/components/     React components (shadcn/ui base)
src/hooks/          Client state, including the tour state machine (use-tour.ts)
prisma/             Schema, migrations, seed
tests/              Vitest suites (141 files; 130 in the default run)
scripts/            Build gates (tts, security audit, perf budget, tour eval),
                    ingestion, env check, DB health and migration helpers
docs/               Architecture, env vars, runbook, decision records
infra/              Postgres and PgBouncer config used by docker-compose.yml
.github/workflows/  CI
AGENTS.md           Product rules and the checks a change has to pass

experiments/        Not part of the web app, and not installed, built, linted or
                    tested: a Python prototype (simulations, event bus, its Docker
                    and Kubernetes files), three client scaffolds (mobile-app,
                    native, partner-dashboard) and Checkly definitions.
                    See experiments/README.md.
```

## Status and limits

- **Not deployed.** There is no hosted instance linked from this repository. `vercel.json` only declares one cron route.
- **The production build does not hydrate in Chrome.** Served with `next start`, every script is blocked by the app's own Content-Security-Policy (`script-src` in `src/lib/security-headers.ts` uses `'strict-dynamic'` with no nonce or hash), so `/start` stays on its loading state. Found in December 2026 while trying to take a screenshot, which is why there is none here; not yet fixed.
- **Type check passes for the web app only.** `npx tsc --noEmit` reports 0 errors with `strict` on. The root `tsconfig.json` covers `src/` and the root config files; everything under `experiments/` is excluded because those are separate packages whose dependencies are not installed at the root. The sub-apps there have not been type-checked or built.
- **Lint passes with warnings.** `npm run lint` reports 0 errors and about 2,150 warnings, nearly all unused variables and imports. `no-explicit-any` is an error in `src/` and downgraded to a warning in `tests/` and `scripts/`, where about 340 uses remain, mostly in test fixtures. Nothing under `experiments/` is linted.
- **The tour route was repaired, not rewritten.** A merge had left `src/app/api/tour/generate/route.ts` as a mix of two versions. It has been reconciled (response stops are full `VisitPlanStop` objects with database ids, JSON columns are written as JSON, bad bodies return 400) and `tests/tour-generate-route.test.ts` calls the real handler with Prisma and the data refresh mocked. It has still not been exercised against a real database. Two known gaps are left as they were: usage is recorded for billing before the request is validated, and `visitPlan.conflicts` is always empty on the main path.
- **The visit page lost two banners in that merge.** `src/app/visit/page.tsx` follows the refactored hook/component version; the "reading guide active" and stale-data warning banners from the other branch were not carried over.
- **RBAC middleware is on, but there is no login page.** `src/middleware.ts` enforces route classes when `MIDDLEWARE_MODE` is unset: against a production build, `/admin` and `/settings` redirect to `/auth/login` and protected API routes return 401. That login page does not exist in `src/app`, so the redirect ends in a 404; sign-in works only through the NextAuth API routes. `.env.example` sets `MIDDLEWARE_MODE="passthrough"` for local development, which skips the middleware and leaves the per-route guards in `src/lib/auth/route-guards.ts` as the only check. Next.js 16 prints a deprecation notice for the `middleware` file name.
- **Auth rate limits are per process by default.** Register, password reset, two-factor, refresh and account routes allow 10 requests per 15 minutes per client through the same limiter as the scan and tour routes. Without `REDIS_URL` its counters live in process memory, so they reset on restart and are not shared between instances.
- **Hook and component refactors are not covered by runtime tests.** Fixing the React Compiler lint rules meant restructuring state in about 60 hooks and components. They type-check, lint and build, but the test suite has no component rendering tests, so that work has not been verified in a browser.
- **CI.** On push and pull request the workflow runs lint, type check, unit tests with coverage, and `next build`. Three jobs stay manual-only (`workflow_dispatch`): tour-generation (its npm script does not exist), e2e (the Vitest config excludes `tests/e2e`) and database integration (migrate and seed against Postgres have not been verified). GitHub Actions is enabled and the workflow passes on `main` (the badge at the top shows the latest run).
- **Test coverage is about a third.** 34.7% of lines in `src/lib` and `src/app/api`; the text-to-speech code is at 28%. CI enforces the current level as a floor, not the 50% the config originally asked for.
- **Integrations are untested against live services.** Stripe, ElevenLabs, HuggingFace, S3/R2, Resend, PostHog and PagerDuty code paths exist and are unit-tested with mocks; none has been run against a real account from this repository.
- **Group tours use SSE, not WebSocket**, despite the `/ws` route name.
- **Languages.** Eight language codes are declared (en, es, he, fr, de, zh, ja, ar); many template sets only cover a few of them and fall back to English.
- **The Python prototype under `experiments/` is not runnable as a system.** The `experiments/infra/docker` images reference a `requirements.txt` and a `src.worker.main` module that are not in the repository. The simulation scripts themselves run and pass their own checks.
- **Much of `src/lib` is breadth, not depth.** Modules such as `growth-os`, `gtm` and `strategy` are typed planning data and calculators with tests; nothing under `src/app` or `src/components` imports them.

## Contact

[github.com/119adarl](https://github.com/119adarl)

## Copyright

Copyright (c) 2026 Adar Leibovitch. All rights reserved. Source is published for review; no license is granted.
