# Architecture

> System design and module documentation for MuseStream.

## System Overview

MuseStream is a Next.js 16 application deployed on Vercel with PostgreSQL (Prisma), Redis (ioredis), and S3/R2 object storage. The architecture is designed around three principles:

1. **Voice-first, text-always** — Audio narration is the default experience; text is always available as a fallback if TTS fails, rate-limits hit, or the user prefers reading.
2. **Defense in depth** — Every sensitive route has both middleware-level and handler-level auth guards. Security is audited automatically.
3. **Graceful degradation** — Redis unavailable? Falls back to in-memory. Premium TTS down? Falls back to free tier. Offline? Service worker serves cached tours.

## Request Lifecycle

```
Browser ──▶ Vercel Edge ──▶ Next.js Middleware ──▶ API Route Handler
                                    │
                          ┌─────────▼──────────┐
                          │ classifyRoute()     │
                          │ (middleware-rules.ts)│
                          └─────────┬──────────┘
                                    │
                    ┌───────────────┼───────────────┐
                    ▼               ▼               ▼
               public          protected       admin/cron
               (pass)       (require session) (require role + guard)
```

1. **Edge Middleware** (`src/middleware.ts`) — Runs on every request. Classifies the route via `classifyRoute()` from `middleware-rules.ts`. Returns 401/403 for unauthorized access.

2. **Route Guards** (`src/lib/auth/route-guards.ts`) — Handler-level defense-in-depth. Every admin, cron, and moderation route calls `requireAdmin()`, `requireCurator()`, or `requireCron()` at the top of its handler, independent of middleware.

3. **Rate Limiting** (`src/lib/rate-limit.ts`) — Redis-backed sliding window with per-user+per-IP policy tiers. Abuse telemetry tracks repeat offenders with escalating penalties.

4. **Handler Logic** — Business logic in the route handler, delegating to service modules in `src/lib/`.

## Module Map

### Authentication (`src/lib/auth/`)

```
auth/
├── index.ts           # NextAuth v5 config (Google, Apple, Credentials)
├── rbac.ts            # Role hierarchy, permission matrix, 24 permissions
├── route-guards.ts    # requireAdmin, requireCurator, requireCron, requirePermission
├── tokens.ts          # Email verification + password reset token lifecycle
├── password.ts        # Argon2id hashing with automatic rehash on login
└── two-factor.ts      # TOTP 2FA (encrypted secret storage, verify, enable/disable)
```

**Roles**: `visitor` (0) < `curator` (1) < `museum_admin` (2) < `super_admin` (3)

**Auth flows**:
- Email/password registration with email verification
- Social login (Google, Apple) with automatic account linking
- Password reset via secure token + localized email
- TOTP 2FA enrollment and verification gate
- JWT sessions with database-backed refresh tokens
- Anonymous-to-authenticated migration (preserves tour history)

### Billing (`src/lib/billing/`)

```
billing/
├── index.ts              # Public API barrel export
├── stripe.ts             # Stripe client, webhook signature verification
├── plans.ts              # Plan definitions (Free, Plus, Pro) with Stripe price IDs
├── checkout.ts           # Checkout sessions, portal, plan changes, refunds
├── usage.ts              # Per-cycle tour usage metering
├── webhook-ledger.ts     # Event ledger (Redis) — idempotency, audit trail
├── webhook-processor.ts  # Resilient processing — retry, DLQ, replay
└── drift-detector.ts     # DB vs Stripe state comparison + auto-resolution
```

**Webhook resilience**:
1. Event arrives → signature verified → recorded in ledger as `received`
2. Handler executes → success: `completed`, failure: `failed`
3. After 3 failures → moved to dead-letter queue
4. Admin can replay individual events or drain the entire DLQ
5. Drift detector compares local subscriptions against Stripe API

### Email (`src/lib/email/`)

```
email/
├── templates.ts       # Localized HTML/text templates (en, es, fr)
├── provider.ts        # Provider abstraction (Resend → SMTP → console)
├── send.ts            # High-level send functions (verification, password reset)
└── bounce-handler.ts  # Suppression list, bounce/complaint processing
```

**Provider priority**: Resend API → SMTP (Nodemailer) → Console (dev fallback)

**Resilience**: Exponential backoff with jitter, permanent vs retryable error classification, suppression list to protect sender reputation.

### TTS (`src/lib/tts/`)

```
tts/
├── index.ts              # Public API
├── tts-service.ts        # Core TTS service (multi-provider)
├── tier-router.ts        # Free/premium voice routing based on subscription
├── batch-synthesizer.ts  # Chunk long text, synthesize in parallel
├── redis-cache.ts        # Redis-backed audio cache (30-day TTL)
├── audio-cdn.ts          # S3/R2 CDN upload/retrieval
├── pre-generator.ts      # Background TTS for popular tours (budget-capped)
└── guide-characters.ts   # Voice personalities (timbre, pace, SSML style)
```

**Data flow**: Text → chunk → cache check → tier route → synthesize → CDN upload → serve URL

### Tour Engine (`src/lib/tour-engine/`, `src/lib/planner/`, `src/lib/narration/`)

```
planner/
├── planner-main.ts              # Two-stage tour planning
├── observability-quality-telemetry.ts  # Tour quality metrics
└── index.ts

tour-engine/
├── index.ts                     # Adaptive tour runtime
└── ...

narration/
├── index.ts                     # Narrative generation
└── ...
```

**Tour generation pipeline**:
1. **Preflight** — Check museum data sufficiency (minimum 5 real stops)
2. **Planning** — Route optimization, time constraints, walking directions
3. **Narration** — Emotional arc, contemplative pauses, guide personality
4. **Validation** — Invariant checks, provenance verification

### Group Tours (`src/lib/group/`)

```
group/
├── index.ts            # Public API
├── types.ts            # Room, participant, message types
├── redis-store.ts      # Redis-backed room state (Hash, List, Stream, PubSub)
├── room-manager.ts     # Room lifecycle (create, join, leave, close)
├── chat.ts             # Chat with rate limiting
└── ws-handler.ts       # WebSocket handler for real-time sync
```

**Redis key schema**:
- `room:{id}` — Room state (Hash)
- `room:{id}:members` — Participants (Hash)
- `room:{id}:messages` — Chat history (List, capped at 500)
- `room:{id}:events` — Event stream for reconnection replay (Stream, capped at 1000)
- `joincode:{code}` — Room lookup (String, TTL = room TTL)

### Content Ingestion (`src/lib/content-ingestion/`)

```
content-ingestion/
├── index.ts                    # Pipeline orchestrator
├── refresh-worker.ts           # Stale data detection + batch refresh
└── providers/
    ├── artic-ingestion.ts      # Art Institute of Chicago
    ├── met-ingestion.ts        # Metropolitan Museum of Art
    ├── rijks-ingestion.ts      # Rijksmuseum
    ├── smithsonian-ingestion.ts
    ├── cooperhewitt-ingestion.ts
    └── nga-ingestion.ts        # National Gallery of Art
```

### Moderation (`src/lib/moderation/`)

Content versioning with curator review workflows. Every content change creates a `ContentVersion` with diff tracking. Curators approve/reject via `/api/moderation/review`. Visitors can report content via `/api/moderation/report` (rate-limited, no auth required).

### Security (`src/lib/security/`)

```
security/
├── index.ts              # Public API
├── route-inventory.ts    # Discovers all 55 API routes, extracts methods, classifies protection
├── audit-checks.ts       # 14 security checks across 6 categories
└── audit-report.ts       # Snapshot generator for CI blocking (JSON + human-readable)
```

**Audit categories**: AUTH, RBAC, RATE, SAFE, HTTP, DEPTH

**CI integration**: `npm run security-audit-gate` compares against committed baseline, blocks on new CRITICAL/HIGH findings.

### Observability (`src/lib/observability/`)

```
observability/
├── index.ts          # Public API
├── sentry.ts         # Error tracking + performance tracing
├── posthog.ts        # Product analytics
├── pagerduty.ts      # Incident alerting
└── metrics.ts        # Prometheus-compatible metrics
```

### Rate Limiting (`src/lib/rate-limit.ts`)

Single-file module with Redis-backed sliding window and token bucket:

| Tier | Multiplier | Description |
|------|-----------|-------------|
| `anonymous` | 0.5x | Shared bucket (no IP available) |
| `visitor` | 1.0x | Individual IP, not logged in |
| `authenticated` | 1.5x | Logged-in user |
| `premium` | 3.0x | Paid subscriber |
| `admin` | 10.0x | Museum admin / super admin |

**Escalation**: Repeat offenders get progressively reduced limits (75% → 50% → 25%).

## Data Model

38 Prisma models organized into domains:

```
┌─────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│   IDENTITY      │     │    MUSEUM         │     │    TOURS         │
│                 │     │                  │     │                  │
│ User            │──┐  │ Museum           │──┐  │ VisitPlan        │
│ Account         │  │  │ Gallery          │  │  │ VisitPlanStop    │
│ AuthSession     │  │  │ MuseumObject     │  │  │ VisitSession     │
│ RefreshToken    │  │  │ FloorplanImage   │  │  │ VisitorPreferences│
│ EmailVerifToken │  │  │ QrAnchor         │  │  │ VisitBehavior    │
│ PasswordReset   │  │  │ AnchorEdge       │  │  │                  │
│ TwoFactorSecret │  │  │ MuseumBranding   │  │  │                  │
│ AuthAuditLog    │  │  │                  │  │  │                  │
└─────────────────┘  │  └──────────────────┘  │  └──────────────────┘
                     │                        │
┌─────────────────┐  │  ┌──────────────────┐  │  ┌──────────────────┐
│   BILLING       │  │  │    CONTENT       │  │  │    GROUP         │
│                 │  │  │                  │  │  │                  │
│ Subscription    │──┘  │ ContentVersion   │──┘  │ GroupRoom        │
│ UsageCycle      │     │ ContentApproval  │     │ RoomParticipant  │
│ UserPaymentMethod│    │ NarrationVersion │     │ GroupChatMessage │
│ MuseumRevenue   │     │ BlogPost         │     │ GroupTourFavorite│
│                 │     │ CityLandingPage  │     │                  │
└─────────────────┘     └──────────────────┘     └──────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│   OPERATIONS                                                      │
│                                                                    │
│ OnboardingRequest · IngestionJob · TTSUsageEvent                  │
│ DeduplicationLog · ModerationFlag · ContentReport                 │
└──────────────────────────────────────────────────────────────────┘
```

## External Service Integration

| Service | Purpose | Env Vars | Fallback |
|---------|---------|----------|----------|
| PostgreSQL | Primary database | `DATABASE_URL` | None (required) |
| Redis | Cache, PubSub, rate limiting | `REDIS_URL` | In-memory |
| Stripe | Billing, subscriptions | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Features disabled |
| Resend | Transactional email | `RESEND_API_KEY` | SMTP → Console |
| Sentry | Error tracking | `SENTRY_DSN` | Console logging |
| PostHog | Product analytics | `POSTHOG_API_KEY` | Disabled |
| PagerDuty | Incident alerting | `PAGERDUTY_ROUTING_KEY` | Console logging |
| S3/R2 | Audio CDN | `CDN_BUCKET_NAME`, `CDN_*` | Local file serve |
| Google OAuth | Social login | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Provider hidden |
| Apple Sign In | Social login | `AUTH_APPLE_ID`, `AUTH_APPLE_SECRET` | Provider hidden |

## Security Architecture

### Authentication Layers

```
Layer 1: Edge Middleware
  └── classifyRoute() → public / protected / admin / curator / super_admin

Layer 2: Handler Guards (defense-in-depth)
  └── requireAdmin() / requireCurator() / requireCron()
  └── Returns 401 (no session) or 403 (insufficient role)

Layer 3: Domain Authorization
  └── Museum-scoped access (admin can only see their museums)
  └── Permission checks (can(role, "tours:create"))
```

### Rate Limiting Architecture

```
Request → Identity Resolution → Policy Tier → Effective Limit
                                                      │
                                              Sliding Window Check
                                                      │
                                        ┌─────────────┼─────────────┐
                                        │             │             │
                                     ALLOWED      RATE LIMITED   ESCALATED
                                        │             │             │
                                   Issue Ticket    429 + Headers  Reduced Limit
                                        │             │             │
                                   On Success:    Record in      Higher penalty
                                   Commit Ticket  Abuse Ledger   next time
```

### Webhook Security

- **Stripe**: `stripe.webhooks.constructEvent()` with `STRIPE_WEBHOOK_SECRET`
- **Resend**: HMAC-SHA256 signature verification with `RESEND_WEBHOOK_SECRET`
- Both use raw body parsing (no JSON parse before verification)

## Test Architecture

33 test suites with 1,500+ assertions covering:

| Category | Suites | Key Tests |
|----------|--------|-----------|
| Security | 5 | Middleware auth, route guards, security headers, endpoint audit, blog XSS |
| Infrastructure | 3 | Rate limiting, email delivery, Stripe webhooks |
| Tour Quality | 10+ | Narrative, pacing, emotional arc, constraints, invariants |
| Integration | 5+ | Group Redis, TTS, voice QA, audience adaptation |

CI gates block merges on:
- New CRITICAL/HIGH security findings (`security-audit-gate`)
- TTS quality regressions (`tts:quality-gate`)
- Tour invariant violations (`invariant-gate`)
- Known regression patterns (`regression-gate`)
