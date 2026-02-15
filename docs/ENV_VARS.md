# Environment Variables

> Complete matrix of all environment variables used by MuseStream.

## Quick Start (Minimum for Local Dev)

```bash
DATABASE_URL="postgresql://user:pass@localhost:5432/musestream"
AUTH_SECRET="$(openssl rand -base64 32)"
NEXTAUTH_URL="http://localhost:3000"
```

Everything else is optional. The app gracefully falls back to in-memory stores, console email, free TTS, and local file storage.

---

## Full Matrix

### Database

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string. Use PgBouncer for production. Example: `postgresql://user:pass@host:5432/musestream?pgbouncer=true&connection_limit=10` |
| `DATABASE_POOL_SIZE` | No | `10` | Prisma connection pool size |
| `DATABASE_TIMEOUT_MS` | No | `5000` | Connection timeout in ms |
| `DATABASE_QUERY_TIMEOUT_MS` | No | `10000` | Query timeout in ms |

### Authentication

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `AUTH_SECRET` | **Yes** | — | NextAuth secret. Generate: `openssl rand -base64 32` |
| `NEXTAUTH_URL` | **Yes** | — | Canonical app URL (e.g., `https://musestream.app`). Used for callback URLs, email links. |
| `AUTH_GOOGLE_ID` | No | — | Google OAuth 2.0 client ID. Provider hidden if unset. |
| `AUTH_GOOGLE_SECRET` | No | — | Google OAuth 2.0 client secret |
| `AUTH_APPLE_ID` | No | — | Apple Sign In service ID |
| `AUTH_APPLE_SECRET` | No | — | Apple Sign In private key |
| `AUTH_JWT_MAX_AGE` | No | `3600` | JWT max age in seconds (1 hour default) |
| `TOTP_ENCRYPTION_KEY` | No | — | AES key for encrypting TOTP secrets at rest. Required if 2FA is enabled in production. Generate: `openssl rand -hex 32` |

### Middleware

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `MIDDLEWARE_MODE` | No | `enforced` | Auth enforcement mode. `enforced` = full route-level RBAC enforcement (production default). `passthrough` = skip all auth checks, allow all requests (for local dev without a database). **Never set to `passthrough` in production.** |

### Redis

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `REDIS_URL` | No | — | Redis connection string (e.g., `redis://host:6379`). Falls back to in-memory if unset. Used by: rate limiter, TTS cache, group tours, webhook ledger, email bounce handler. |
| `GROUP_KEY_PREFIX` | No | `group:` | Redis key prefix for group tour data |
| `REDIS_TTS_PREFIX` | No | `tts:` | Redis key prefix for TTS cache |

### Billing (Stripe)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `STRIPE_SECRET_KEY` | No | — | Stripe API secret key. Billing features disabled if unset. |
| `STRIPE_WEBHOOK_SECRET` | No | — | Stripe webhook signing secret (`whsec_...`) |
| `STRIPE_PRICE_FREE` | No | `price_free` | Stripe Price ID for Free plan |
| `STRIPE_PRODUCT_FREE` | No | `prod_free` | Stripe Product ID for Free plan |
| `STRIPE_PRICE_PLUS` | No | `price_plus` | Stripe Price ID for Plus plan |
| `STRIPE_PRODUCT_PLUS` | No | `prod_plus` | Stripe Product ID for Plus plan |
| `STRIPE_PRICE_PRO` | No | `price_pro` | Stripe Price ID for Pro plan |
| `STRIPE_PRODUCT_PRO` | No | `prod_pro` | Stripe Product ID for Pro plan |

### Email

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `RESEND_API_KEY` | No | — | Resend API key. Falls back to SMTP if unset. |
| `RESEND_WEBHOOK_SECRET` | No | — | Resend/Svix webhook signing secret for bounce handling |
| `SMTP_HOST` | No | — | SMTP server hostname. Used as fallback if Resend is unavailable. |
| `SMTP_PORT` | No | `587` | SMTP port |
| `SMTP_SECURE` | No | `false` | Use TLS for SMTP (`true`/`false`) |
| `SMTP_USER` | No | — | SMTP username |
| `SMTP_PASS` | No | — | SMTP password |
| `EMAIL_FROM` | No | `MuseStream <noreply@musestream.app>` | Sender address for transactional emails |
| `EMAIL_REPLY_TO` | No | — | Reply-to address for transactional emails |

### TTS (Text-to-Speech)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `TTS_DEFAULT_TIER` | No | `free` | Default TTS tier (`free` = Edge TTS, `premium` = ElevenLabs) |
| `TTS_PREMIUM_VOICE_IDS` | No | — | Comma-separated ElevenLabs voice IDs for premium tier |
| `TTS_BATCH_MAX_CHARS` | No | `4500` | Max characters per TTS batch chunk |
| `TTS_BATCH_CONCURRENCY` | No | `2` | Parallel TTS synthesis workers |
| `TTS_CACHE_TTL_DAYS` | No | `30` | Redis TTS cache TTL in days |
| `TTS_PREGEN_BUDGET_USD` | No | `50` | Daily budget cap for TTS pre-generation (denial-of-wallet protection) |
| `TTS_PREGEN_MAX_TOURS` | No | `100` | Max tours per pre-generation run |
| `TTS_PREGEN_CONCURRENCY` | No | `3` | Parallel pre-generation workers |

### CDN (Audio Storage)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CDN_BUCKET_NAME` | No | — | S3/R2 bucket name. Falls back to local if unset. |
| `CDN_PUBLIC_URL` | No | — | Public CDN URL prefix (e.g., `https://cdn.musestream.app`) |
| `CDN_ACCESS_KEY_ID` | No | — | S3/R2 access key |
| `CDN_SECRET_ACCESS_KEY` | No | — | S3/R2 secret key |
| `CDN_PROVIDER` | No | `r2` | Storage provider: `r2` (Cloudflare) or `s3` (AWS) |
| `CDN_REGION` | No | `us-east-1` | S3 region |
| `CDN_ENDPOINT` | No | — | Custom S3 endpoint (for R2 or MinIO) |

### Observability

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `SENTRY_DSN` | No | — | Sentry DSN for error tracking |
| `SENTRY_ENVIRONMENT` | No | `NODE_ENV` | Sentry environment tag |
| `SENTRY_RELEASE` | No | `musestream@dev` | Sentry release tag |
| `SENTRY_TRACES_SAMPLE_RATE` | No | `0.1` | Sentry performance tracing sample rate (0.0 - 1.0) |
| `POSTHOG_API_KEY` | No | — | PostHog project API key |
| `POSTHOG_HOST` | No | `https://us.i.posthog.com` | PostHog instance URL |
| `PAGERDUTY_ROUTING_KEY` | No | — | PagerDuty Events API routing key |
| `PAGERDUTY_ENABLED` | No | `false` | Enable PagerDuty alerting (`true`/`false`) |
| `METRICS_SECRET` | No | — | Secret for `/api/metrics` endpoint access |

### Cron Jobs

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CRON_SECRET` | No | — | Bearer token for cron job authentication. Must match `Authorization: Bearer <secret>` header. |
| `REFRESH_STALE_HOURS` | No | `24` | Hours before museum data is considered stale |
| `REFRESH_BATCH_SIZE` | No | `10` | Museums to refresh per cron run |
| `REFRESH_DELAY_MS` | No | `5000` | Delay between museum refreshes (rate limit external APIs) |

### Museum Data Providers

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `COOPERHEWITT_API_KEY` | No | — | Cooper Hewitt Museum API key |
| `RIJKS_API_KEY` | No | — | Rijksmuseum API key |
| `APPFOLLOW_API_KEY` | No | — | AppFollow API key (competitive intelligence) |

### Admin

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ADMIN_API_KEY` | No | — | API key for admin-only endpoints (TTS analytics) |

### SEO / Public

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NEXT_PUBLIC_SITE_URL` | No | `https://musestream.app` | Public site URL for SEO metadata |
| `NEXT_PUBLIC_FORCE_SW` | No | — | Force service worker registration in development |

### Node.js

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | No | `development` | Runtime environment: `development`, `production`, `test` |

---

## Environment by Deployment Stage

### Local Development

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/musestream_dev"
AUTH_SECRET="dev-secret-not-for-production"
NEXTAUTH_URL="http://localhost:3000"
MIDDLEWARE_MODE="passthrough"  # Skip auth checks for local dev without DB
# Everything else uses defaults / fallbacks
```

### Staging

```bash
DATABASE_URL="postgresql://..."
AUTH_SECRET="<generated>"
NEXTAUTH_URL="https://staging.musestream.app"
REDIS_URL="redis://staging-redis:6379"
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
RESEND_API_KEY="re_..."
SENTRY_DSN="https://...@sentry.io/..."
SENTRY_ENVIRONMENT="staging"
CRON_SECRET="<generated>"
METRICS_SECRET="<generated>"
# MIDDLEWARE_MODE omitted → defaults to "enforced"
```

### Production

All staging variables plus:

```bash
NEXTAUTH_URL="https://musestream.app"
SENTRY_ENVIRONMENT="production"
SENTRY_TRACES_SAMPLE_RATE="0.05"
PAGERDUTY_ROUTING_KEY="<routing-key>"
PAGERDUTY_ENABLED="true"
POSTHOG_API_KEY="phc_..."
CDN_BUCKET_NAME="musestream-audio"
CDN_PUBLIC_URL="https://cdn.musestream.app"
CDN_ACCESS_KEY_ID="..."
CDN_SECRET_ACCESS_KEY="..."
AUTH_GOOGLE_ID="..."
AUTH_GOOGLE_SECRET="..."
TOTP_ENCRYPTION_KEY="<generated-hex-32>"
```

---

## Security Notes

1. **Never commit `.env` files**. Use `.env.local` for development (gitignored).
2. **Rotate secrets regularly**: `AUTH_SECRET`, `CRON_SECRET`, `TOTP_ENCRYPTION_KEY`.
3. **Use different Stripe keys per environment**: `sk_test_` for staging, `sk_live_` for production.
4. **Vercel environment variables**: Set all production vars in the Vercel dashboard, not in code.
5. **`REDIS_URL`** should use TLS in production: `rediss://host:6380`.
