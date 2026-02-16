# MuseStream

> Voice-first AI museum tour guide. Put on headphones, pick a museum, and let the tour begin.

MuseStream is a production-grade, mobile-first web application that provides personalized, voice-guided museum tours. Visitors receive real tour routes with walking directions, narrated by a warm human-like voice, with live Q&A, OCR label scanning, and group tour support.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | Next.js 16, React 19, TypeScript 5 |
| **Styling** | Tailwind CSS v4, shadcn/ui, Framer Motion |
| **Database** | PostgreSQL (Prisma ORM, PgBouncer pooling) |
| **Cache / PubSub** | Redis (ioredis) — rate limiting, TTS cache, group tours, webhook ledger |
| **Auth** | NextAuth v5 (Google, Apple, email/password with Argon2id, TOTP 2FA) |
| **Billing** | Stripe (subscriptions, checkout, webhooks, usage metering) |
| **TTS** | Edge TTS (free tier), ElevenLabs (premium), with S3/R2 CDN caching |
| **OCR** | Tesseract.js (client-side label scanning) |
| **Email** | Resend (primary), SMTP (fallback) — transactional auth flows |
| **Observability** | Sentry, PostHog, PagerDuty, Prometheus metrics |
| **Offline** | Workbox service worker, Dexie (IndexedDB) |
| **Infra** | Vercel (hosting), S3/R2 (audio CDN) |

## Architecture Overview

```
                    ┌──────────────────────────────────────────────┐
                    │              VISITOR DEVICES                  │
                    │   /start  /visit  /quick  /group  /scan      │
                    └────────────────────┬─────────────────────────┘
                                         │
                    ┌────────────────────▼─────────────────────────┐
                    │         NEXT.JS MIDDLEWARE                    │
                    │   Route classification · RBAC enforcement     │
                    │   Public / Protected / Admin / Cron / Super   │
                    └────────────────────┬─────────────────────────┘
                                         │
          ┌──────────────────────────────┼──────────────────────────────┐
          │                              │                              │
   ┌──────▼──────┐              ┌───────▼───────┐            ┌────────▼────────┐
   │  PUBLIC API  │              │ AUTHENTICATED │            │   ADMIN / CRON  │
   │              │              │               │            │                 │
   │ /api/museum  │              │ /api/billing  │            │ /api/admin/*    │
   │ /api/tour    │              │ /api/auth/*   │            │ /api/cron/*     │
   │ /api/voice   │              │ /api/group    │            │ /api/moderation │
   │ /api/qa      │              │ /api/prefs    │            │ /api/webhooks   │
   │ /api/scan    │              │               │            │ /api/metrics    │
   │ /api/session │              │               │            │                 │
   └──────┬───────┘              └───────┬───────┘            └────────┬────────┘
          │                              │                              │
          └──────────────────────────────┼──────────────────────────────┘
                                         │
                    ┌────────────────────▼─────────────────────────┐
                    │              SERVICE LAYER                    │
                    │                                               │
                    │   auth/     billing/    tts/      group/      │
                    │   email/    security/   planner/  moderation/ │
                    │   content-ingestion/    observability/        │
                    │   tour-engine/  narration/  provenance/       │
                    └──────┬─────────────┬─────────────┬───────────┘
                           │             │             │
                    ┌──────▼──┐   ┌──────▼──┐   ┌─────▼────┐
                    │ Postgres │   │  Redis  │   │  S3/R2   │
                    │ (Prisma) │   │(ioredis)│   │ (CDN)    │
                    └──────────┘   └─────────┘   └──────────┘
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full module documentation.

## Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL 15+
- Redis 7+ (optional — in-memory fallback for dev)

### Installation

```bash
# Clone and install
git clone <repo-url> && cd MuseumGuide
npm install

# Setup database
cp .env.example .env.local   # Fill in required vars
npx prisma migrate deploy
npx prisma generate
npm run db:seed              # Optional: seed sample data

# Start development server
npm run dev
```

The app will be available at [http://localhost:3000](http://localhost:3000).

### Environment Variables

See [docs/ENV_VARS.md](docs/ENV_VARS.md) for the complete matrix. Minimum for local dev:

```bash
# Database (required)
DATABASE_URL="postgresql://user:pass@localhost:5432/musestream"

# Auth (required)
AUTH_SECRET="generate-with-openssl-rand-base64-32"
NEXTAUTH_URL="http://localhost:3000"

# Everything else is optional for local development.
# The app gracefully falls back to in-memory stores, console email,
# free TTS tier, and local file storage.
```

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── admin/           # Museum dashboard, billing webhooks, analytics, onboarding
│   │   ├── auth/            # Register, login, 2FA, verify-email, reset-password, refresh
│   │   ├── billing/         # Stripe checkout, portal, subscription management
│   │   ├── cron/            # Scheduled: museum refresh, TTS pregen, GDPR cleanup
│   │   ├── group/           # Real-time group tours (WebSocket, rooms, chat)
│   │   ├── metrics/         # Prometheus-compatible metrics endpoint
│   │   ├── moderation/      # Content review, version control, visitor reports
│   │   ├── museum/          # Resolve, sync, ingest, floorplan, QR anchors, nearby
│   │   ├── observability/   # Real-time SSE monitoring
│   │   ├── qa/              # Grounded Q&A with live guide mode
│   │   ├── scan/            # OCR label scanning with exhibit matching
│   │   ├── session/         # Anonymous visit sessions
│   │   ├── tour/            # Tour generation, preflight checks
│   │   ├── tour-engine/     # Heartbeat, generation, validation, sufficiency
│   │   ├── voice/           # TTS synthesis, preview, voice samples, comparison
│   │   └── webhooks/        # Stripe + email provider webhooks
│   ├── admin/               # Museum admin dashboard (objects, analytics, QR, branding)
│   ├── auth/                # Login, register pages
│   ├── blog/                # Content marketing (sanitized markdown → HTML)
│   ├── group/               # Group tour join page
│   ├── museums/             # Museum profile SEO pages
│   ├── settings/            # User settings, billing
│   ├── start/               # Museum selection screen
│   ├── visit/               # Live tour interface
│   ├── quick/               # Quick-start anonymous tour
│   └── [citySlug]/          # City landing pages (SEO)
├── components/
│   ├── ui/                  # shadcn/ui base components
│   ├── rate-limit-banner.tsx # Graceful rate-limit UX with countdown
│   ├── scan-button.tsx      # Camera OCR scanner
│   └── ...                  # Tour, audio, group, admin components
├── hooks/
│   └── use-tour.ts          # Core tour state machine
├── lib/
│   ├── auth/                # NextAuth config, RBAC, route guards, tokens, 2FA
│   ├── billing/             # Stripe, plans, checkout, usage, webhooks, drift detection
│   ├── content-ingestion/   # Museum data providers (Art Institute, Met, Rijks, etc.)
│   ├── email/               # Transactional email (templates, providers, bounce handling)
│   ├── errors/              # Structured error handling
│   ├── group/               # Redis-backed group tours (rooms, chat, WebSocket)
│   ├── moderation/          # Content versioning, approval workflows
│   ├── narration/           # Narrative engine, scriptwriting, emotional arc
│   ├── observability/       # Sentry, PostHog, PagerDuty, Prometheus metrics
│   ├── offline/             # Service worker, IndexedDB sync
│   ├── planner/             # Tour planning and optimization
│   ├── provenance/          # Data source attribution and confidence scoring
│   ├── security/            # Endpoint audit suite, route inventory
│   ├── tts/                 # TTS service, tier routing, CDN cache, batch synthesis
│   ├── tour-engine/         # Adaptive pacing, heartbeat, validation
│   ├── db.ts                # Prisma client with connection pooling
│   ├── middleware-rules.ts  # Route classification (pure functions)
│   ├── rate-limit.ts        # Redis-backed rate limiter with policy tiers
│   └── security-headers.ts  # CSP, HSTS, permissions policy
├── middleware.ts            # Edge middleware — RBAC enforcement
└── types/                   # Shared TypeScript types
```

## Key Systems

### Authentication & Authorization
- NextAuth v5 with Google, Apple, and email/password providers
- Argon2id password hashing with automatic rehashing
- TOTP two-factor authentication
- Email verification and password reset (3-locale templates)
- Hierarchical RBAC: `visitor` < `curator` < `museum_admin` < `super_admin`
- Defense-in-depth: middleware + handler-level guards on every sensitive route

### Billing
- Stripe integration with 3 plan tiers (Free, Plus, Pro)
- Checkout sessions, customer portal, subscription lifecycle
- Usage metering with per-cycle tour limits
- Resilient webhook processing: event ledger, idempotency, dead-letter queue
- Drift detection between local DB and Stripe API
- Admin replay tooling for failed webhooks

### Tour Engine
- Two-stage tour generation: preflight data sufficiency check, then full generation
- Narrative engine with emotional arc, pacing, and contemplative pauses
- Grounded Q&A with provenance attribution and confidence scoring
- Adaptive pacing based on visitor engagement heartbeat
- Multiple guide characters with distinct voice personalities

### Voice (TTS)
- Tiered TTS: free (Edge TTS) and premium (ElevenLabs) voices
- SSML prosody control (rate, pitch, emphasis)
- Batch synthesis with S3/R2 CDN caching
- Pre-generation pipeline for popular tours
- Daily per-IP character budget (denial-of-wallet protection)

### Group Tours
- Redis-backed real-time rooms with WebSocket
- Join codes, participant tracking, shared favorites
- Chat with rate limiting and message history
- Event streams for reconnection replay
- Configurable room TTL and capacity limits

### Content Ingestion
- Museum data providers: Art Institute of Chicago, Met, Rijksmuseum, Smithsonian, Cooper Hewitt, NGA
- Automated refresh pipeline (stale detection, batch sync)
- Floor plan OCR and QR anchor wayfinding
- Content versioning with curator approval workflows

### Moderation
- Content versioning with diff tracking
- Curator review and approval workflows
- Visitor content reporting (rate-limited)
- Moderation flags and resolution tracking

### Security
- Strict CSP with nonce strategy (camera permissions scoped to scan routes)
- Redis-backed rate limiting with per-user+per-IP policy tiers
- Abuse telemetry with escalating penalties for repeat offenders
- Automated endpoint security audit suite (14 checks, CI-blocking)
- Webhook signature verification (Stripe, Resend)
- HTML sanitization (rehype-sanitize) for blog content
- SSRF protection for external API fetches

### Observability
- Sentry error tracking with release tagging
- PostHog product analytics
- Prometheus metrics endpoint (secret-gated)
- PagerDuty incident routing
- Real-time SSE monitoring dashboard
- Tour quality telemetry

## API Routes (55 endpoints)

| Group | Routes | Auth | Description |
|-------|--------|------|-------------|
| **Auth** | `/api/auth/*` | Public | Register, login, 2FA, verify, reset, refresh |
| **Tour** | `/api/tour/*`, `/api/tour-engine/*` | Public | Generate, preflight, heartbeat, validate, explain |
| **Voice** | `/api/voice/*` | Public | TTS synthesis, preview, samples, comparison |
| **Museum** | `/api/museum/*` | Public | Resolve, sync, ingest, floorplan, QR, nearby |
| **Q&A** | `/api/qa` | Public | Grounded question answering |
| **Scan** | `/api/scan` | Public | OCR label scanning + exhibit matching |
| **Session** | `/api/session` | Public | Anonymous visit session management |
| **Billing** | `/api/billing` | Auth | Checkout, portal, subscription management |
| **Group** | `/api/group/*` | Auth | Room CRUD, join, WebSocket |
| **Admin** | `/api/admin/*` | Admin+ | Dashboard, analytics, onboarding, billing webhooks |
| **Cron** | `/api/cron/*` | Super | Museum refresh, TTS pregen, GDPR cleanup |
| **Moderation** | `/api/moderation/*` | Mixed | Reports (public), review/version (curator+) |
| **Webhooks** | `/api/webhooks/*` | Signature | Stripe, email provider |
| **Metrics** | `/api/metrics` | Secret | Prometheus-compatible metrics |
| **Observability** | `/api/observability/*` | — | Real-time SSE stream |
| **Health** | `/api/ping` | Public | Health check |

## Scripts

### Development
```bash
npm run dev                  # Start dev server
npm run db:studio            # Open Prisma Studio
npm run db:migrate:dev       # Create + apply migrations
npm run ingest:probe         # Probe a museum's API data
```

### Testing (33 test suites)
```bash
npm run test:middleware       # Auth middleware route matching
npm run test:route-guards     # Handler-level authorization
npm run test:security-audit   # Endpoint security audit (79 assertions)
npm run test:security-headers # CSP, HSTS, permissions policy
npm run test:rate-limit       # Redis rate limiter (194 assertions)
npm run test:blog-sanitize    # XSS prevention in blog pipeline
npm run test:email-delivery   # Transactional email (199 assertions)
npm run test:stripe-webhooks  # Webhook resilience (132 assertions)
npm run test:group-redis      # Group tour Redis store
npm run test:quality          # Tour quality E2E
npm run test:tts              # TTS quality gate
npm run test:pacing           # Adaptive pacing engine
```

### CI Gates
```bash
npm run security-audit-gate   # Block on new CRITICAL/HIGH security findings
npm run tts:quality-gate      # Block on TTS quality regressions
npm run invariant-gate        # Block on tour invariant violations
npm run regression-gate       # Block on known regression patterns
npm run prebuild              # Run all gates before build
```

### Production
```bash
npm run build                # Build (runs quality gates first)
npm run build:skip-gate      # Build without gates (emergency deploy)
npm run start                # Start production server
npm run db:migrate           # Apply migrations (production)
npm run db:health            # Database health check
npm run tts:pregen           # Pre-generate TTS for popular tours
npm run tts:analytics        # TTS usage analytics report
npm run ingest:refresh       # Refresh stale museum data
```

## Database Models (38 tables)

Core: `User`, `Account`, `AuthSession`, `RefreshToken`, `Subscription`, `UsageCycle`

Museum: `Museum`, `Gallery`, `MuseumObject`, `FloorplanImage`, `QrAnchor`, `AnchorEdge`

Tours: `VisitPlan`, `VisitPlanStop`, `VisitSession`, `VisitorPreferences`, `VisitBehavior`

Content: `ContentVersion`, `ContentApproval`, `NarrationVersion`, `BlogPost`, `CityLandingPage`

Billing: `Subscription`, `UsageCycle`, `UserPaymentMethod`, `MuseumRevenue`

Group: `GroupRoom`, `RoomParticipant`, `GroupChatMessage`, `GroupTourFavorite`

Operations: `OnboardingRequest`, `IngestionJob`, `TTSUsageEvent`, `DeduplicationLog`, `ModerationFlag`, `ContentReport`, `AuthAuditLog`

See `prisma/schema.prisma` for the full schema with indexes and relations.

## Documentation

### Architecture Decisions (ADRs)

Key design decisions are documented as [Architecture Decision Records](docs/adr/README.md):

| ADR | Decision |
|-----|----------|
| [001](docs/adr/001-no-llm-at-runtime.md) | No LLM API calls at runtime — deterministic templates only |
| [002](docs/adr/002-neural-tts-only.md) | Neural TTS only — browser/OS voices forbidden |
| [003](docs/adr/003-tiered-data-provenance.md) | 5-tier data provenance with strict refusal gates |
| [004](docs/adr/004-refusal-first-philosophy.md) | Refusal-first design — "I don't know" over fabrication |
| [005](docs/adr/005-closed-data-model.md) | Closed data model — no general web retrieval |
| [006](docs/adr/006-ocr-only-scanning.md) | OCR-only scanning — no computer vision |
| [007](docs/adr/007-narrative-arc-tour-structure.md) | Narrative arc tour structure |
| [008](docs/adr/008-cultural-sensitivity-framework.md) | Cultural sensitivity framework |
| [009](docs/adr/009-invariant-enforced-build-gates.md) | Invariant-enforced build gates |
| [010](docs/adr/010-audio-first-narration-design.md) | Audio-first narration design |
| [011](docs/adr/011-content-review-portal.md) | Museum staff content review portal |
| [012](docs/adr/012-sqlite-to-postgresql.md) | SQLite to PostgreSQL migration |
| [013](docs/adr/013-localization-strategy.md) | Localization strategy — phrase layers vs. content |
| [014](docs/adr/014-cold-start-pipeline.md) | 7-stage cold-start pipeline |

### Guides

- [Architecture](docs/ARCHITECTURE.md) — System design, module map, data flows
- [Environment Variables](docs/ENV_VARS.md) — Complete env var matrix with defaults
- [Production Runbook](docs/PRODUCTION_RUNBOOK.md) — Deploy, monitor, troubleshoot
- [PostgreSQL Setup](docs/MIGRATION_POSTGRESQL.md) — Database setup, seeding, health checks
- [Group Tours PRD](docs/02-group-tours-prd.md) — Product requirements
- [Offline Strategy](docs/03-offline-first-strategy.md) — Service worker architecture
- [Scan Experience](docs/04-scan-experience-design.md) — OCR scanning UX design

### Historical Reports

Analysis reports from the development process are archived in [docs/archive/reports/](docs/archive/reports/). These are planning artifacts, not living documentation — see the ADRs above for the decisions that emerged from them.

## Non-Negotiables

1. **Voice-first**: the guide speaks by default; text is always available as fallback
2. **Tour must be real**: generated from actual museum data with provenance attribution
3. **Auto-start**: tour begins within 5 seconds of generation
4. **Accuracy**: every claim grounded with sources and confidence labels
5. **Simple UX**: start a tour in under 30 seconds
6. **Graceful degradation**: rate limits, offline mode, and errors never break the tour

## License

Private - All rights reserved
