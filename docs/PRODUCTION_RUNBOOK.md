# Production Runbook

> Operational procedures for deploying, monitoring, and troubleshooting MuseStream in production.

## Table of Contents

1. [Deployment](#deployment)
2. [Health Checks](#health-checks)
3. [Monitoring](#monitoring)
4. [Incident Response](#incident-response)
5. [Common Issues](#common-issues)
6. [Maintenance Procedures](#maintenance-procedures)
7. [Rollback](#rollback)
8. [Security Operations](#security-operations)

---

## Deployment

### Pre-Deploy Checklist

```bash
# 1. Run all CI gates locally
npm run prebuild              # tts:quality-gate + invariant-gate + regression-gate
npm run security-audit-gate   # Block on new security regressions

# 2. Run the full build
npm run build                 # Includes quality gate

# 3. Verify database migrations
npx prisma migrate status     # Check pending migrations

# 4. Check environment variables
# Ensure all required vars are set in Vercel/deployment platform
```

### Deploy Process (Vercel)

1. **Push to main** — Triggers automatic deployment
2. **Vercel runs**: `npm run build` (which runs `prebuild` gates first)
3. **Database migrations**: Run manually before deploy if schema changed

```bash
# Apply pending migrations (run BEFORE the deploy)
DATABASE_URL="production-url" npx prisma migrate deploy
```

4. **Verify deploy**: Hit `/api/ping` and check Sentry for new errors

### Database Migrations

```bash
# Check migration status
npm run db:migrate:status

# Apply migrations (production — no interactive prompts)
npm run db:migrate

# Create a new migration (development only)
npm run db:migrate:create -- --name add_new_table

# Emergency: reset database (DESTRUCTIVE — staging only)
npm run db:migrate:reset
```

### Post-Deploy Verification

```bash
# Health check
curl -s https://musestream.app/api/ping | jq .
# Expected: { "ok": true, "timestamp": ... }

# Database health
DATABASE_URL="..." npm run db:health

# Verify Stripe webhook is receiving events
# Check Stripe Dashboard → Webhooks → Recent deliveries

# Check Sentry for new errors
# https://sentry.io/organizations/.../issues/?project=musestream
```

---

## Health Checks

### Endpoints

| Endpoint | Method | Auth | Purpose |
|----------|--------|------|---------|
| `/api/ping` | GET/HEAD | None | Basic connectivity |
| `/api/metrics` | GET | `METRICS_SECRET` | Prometheus metrics |
| `/api/observability/realtime` | GET | `METRICS_SECRET` | SSE monitoring stream |

### Automated Checks

```bash
# Simple health check (use in uptime monitoring)
curl -f https://musestream.app/api/ping

# Metrics scrape (Prometheus)
curl -H "Authorization: Bearer $METRICS_SECRET" \
  https://musestream.app/api/metrics

# Database health
npm run db:health
```

### What to Monitor

| Metric | Warning | Critical | Action |
|--------|---------|----------|--------|
| API response time (p99) | > 2s | > 5s | Check DB queries, Redis connectivity |
| Error rate (5xx) | > 1% | > 5% | Check Sentry, review recent deploys |
| Stripe webhook failures | > 0 | > 3 consecutive | Check webhook ledger, replay failed events |
| Database connection pool | > 80% used | > 95% used | Increase `DATABASE_POOL_SIZE`, check for leaks |
| Redis memory | > 80% | > 95% | Check TTLs, run cleanup |
| TTS error rate | > 5% | > 20% | Check provider status, verify API keys |
| Rate limit violations/min | > 50 | > 200 | Check for abuse, review escalation entries |

---

## Monitoring

### Sentry (Errors + Performance)

- **Dashboard**: Check for new unresolved issues daily
- **Alerts**: Configure for spike in error rate, new error types
- **Releases**: Tag each deploy with git SHA via `SENTRY_RELEASE`
- **Performance**: Monitor p50/p95/p99 for tour generation and TTS endpoints

### PostHog (Product Analytics)

- **Key events**: Tour started, tour completed, Q&A asked, scan performed
- **Funnels**: Start → Museum selected → Tour generated → First stop narrated
- **Retention**: Weekly active visitors, tour completion rate

### PagerDuty (Incident Alerting)

Configured via `PAGERDUTY_ROUTING_KEY`. The system triggers alerts for:
- Stripe webhook processing failures (> 3 consecutive)
- Database connection failures
- Critical security audit findings in CI
- TTS provider outage (all providers failing)

### Prometheus Metrics

Exposed at `/api/metrics` (gated by `METRICS_SECRET`). Key metrics:

- `musestream_tour_generations_total` — Tour generation count
- `musestream_tts_requests_total` — TTS synthesis count
- `musestream_tts_chars_total` — TTS characters synthesized
- `musestream_rate_limit_violations_total` — Rate limit violations
- `musestream_webhook_events_total` — Webhook events processed
- `musestream_db_query_duration_seconds` — Database query latency

---

## Incident Response

### Severity Levels

| Level | Criteria | Response Time | Examples |
|-------|----------|---------------|----------|
| **SEV-1** | Service down, data loss risk | 15 min | DB down, auth broken, billing processing stopped |
| **SEV-2** | Major feature degraded | 1 hour | TTS completely down, tour generation failing >50% |
| **SEV-3** | Minor feature impacted | 4 hours | One TTS provider down (fallback works), slow queries |
| **SEV-4** | Low-impact issue | Next business day | UI glitch, non-critical log errors |

### SEV-1: Service Down

```bash
# 1. Verify the outage
curl -s https://musestream.app/api/ping
# If no response or error → confirm outage

# 2. Check Vercel deployment status
# https://vercel.com/dashboard → Deployments

# 3. Check database
DATABASE_URL="..." npm run db:health

# 4. Check Redis
redis-cli -u "$REDIS_URL" ping

# 5. If recent deploy caused it → rollback immediately
# See Rollback section below

# 6. If infrastructure issue → check provider status pages
# - Vercel: https://www.vercel-status.com
# - Neon/Supabase (DB): check provider status
# - Upstash (Redis): check provider status
```

### SEV-2: Stripe Webhooks Failing

```bash
# 1. Check webhook ledger via admin API
curl -H "Authorization: Bearer $ADMIN_TOKEN" \
  "https://musestream.app/api/admin/billing-webhooks?view=stats"

# 2. Check dead-letter queue
curl -H "Authorization: Bearer $ADMIN_TOKEN" \
  "https://musestream.app/api/admin/billing-webhooks?view=dlq"

# 3. Replay failed events
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action":"drain-dlq"}' \
  "https://musestream.app/api/admin/billing-webhooks"

# 4. Run drift detection
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action":"detect-drift"}' \
  "https://musestream.app/api/admin/billing-webhooks"

# 5. Auto-resolve safe drifts
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action":"resolve-drift"}' \
  "https://musestream.app/api/admin/billing-webhooks"
```

### SEV-2: TTS Down

```bash
# TTS has built-in fallback: premium → free → text-only
# If all TTS is failing:

# 1. Check Edge TTS (free tier — no API key needed)
# If working → only premium tier is down

# 2. Check ElevenLabs status
# https://status.elevenlabs.io

# 3. Verify CDN (cached audio may still serve)
curl -I "https://cdn.musestream.app/test-audio.mp3"

# 4. Clear Redis TTS cache if serving stale errors
redis-cli -u "$REDIS_URL" KEYS "tts:*" | head -20
# If corrupted: redis-cli -u "$REDIS_URL" --scan --pattern "tts:*" | xargs redis-cli -u "$REDIS_URL" DEL
```

### SEV-3: Rate Limiting Issues

```bash
# 1. Check abuse telemetry
# Use the admin dashboard or direct API call

# 2. Check for a specific IP/user
# Review recent violations in the rate limit telemetry

# 3. If legitimate users are being blocked:
# - Check if escalation is too aggressive
# - Verify policy tiers are correct (authenticated users should get 1.5x)
# - Temporarily increase limits in the rate-limit config if needed
```

---

## Common Issues

### "PrismaClientInitializationError: Can't reach database server"

```bash
# Check DATABASE_URL is correct
# Check network connectivity to DB host
# Check connection pool isn't exhausted
npm run db:health

# If using PgBouncer, ensure pooler is running
# Increase DATABASE_POOL_SIZE if pool exhaustion
```

### "Stripe webhook signature verification failed"

```bash
# 1. Verify STRIPE_WEBHOOK_SECRET matches Stripe Dashboard
# Stripe Dashboard → Webhooks → Signing secret

# 2. Ensure raw body parsing (no JSON middleware before verification)
# The route at /api/webhooks/stripe handles this correctly

# 3. Check for clock skew (Stripe rejects if >5 min difference)
date -u  # Compare with actual UTC time
```

### "Redis connection refused" / "ECONNREFUSED"

```bash
# Rate limiter and group tours fall back to in-memory automatically.
# TTS cache will miss (cold cache, higher latency).

# 1. Check REDIS_URL
redis-cli -u "$REDIS_URL" ping

# 2. If Redis is down and not critical:
# The app continues to work with in-memory fallbacks.
# Group tour cross-instance sync will be unavailable.

# 3. If persistent: check Redis provider status, connection limits
```

### "Tour generation returns INSUFFICIENT_MUSEUM_DATA"

```bash
# The museum doesn't have enough real data for a quality tour.

# 1. Check museum data freshness
# Admin dashboard → Museum → Data status

# 2. Trigger manual refresh
npm run ingest:refresh

# 3. Probe specific museum
npm run ingest:probe -- --museum "Museum Name"

# 4. Check if API provider is rate-limiting us
# Review REFRESH_DELAY_MS setting
```

### Email delivery failures

```bash
# 1. Check email provider priority
# Resend → SMTP → Console (dev only)

# 2. Check suppression list (bounced addresses are suppressed)
# Suppressed addresses won't receive emails

# 3. Verify RESEND_API_KEY is valid
# Check Resend dashboard for delivery status

# 4. Check bounce webhook is receiving events
# /api/webhooks/email should be registered in Resend dashboard
```

---

## Maintenance Procedures

### Museum Data Refresh

```bash
# Automated (cron — runs daily via Vercel Cron)
# /api/cron/refresh-museums

# Manual trigger
npm run ingest:refresh

# Or via API with cron secret
curl -H "Authorization: Bearer $CRON_SECRET" \
  -X POST https://musestream.app/api/cron/refresh-museums
```

### TTS Pre-Generation

```bash
# Generate TTS audio for popular tours (budget-capped)
npm run tts:pregen

# View TTS usage analytics
npm run tts:analytics

# Or via cron
curl -H "Authorization: Bearer $CRON_SECRET" \
  -X POST https://musestream.app/api/cron/tts-pregen
```

### GDPR Cleanup

```bash
# Automated (cron — runs daily)
# Processes deletion requests older than 30 days

curl -H "Authorization: Bearer $CRON_SECRET" \
  -X POST https://musestream.app/api/cron/gdpr-cleanup
```

### Database Maintenance

```bash
# Check database health
npm run db:health

# Open Prisma Studio (development only)
npm run db:studio

# Seed sample data (development/staging only)
npm run db:seed

# Vacuum and analyze (connect directly to PostgreSQL)
psql "$DATABASE_URL" -c "VACUUM ANALYZE;"
```

### Security Audit

```bash
# Run the automated endpoint security audit
npm run test:security-audit

# CI gate (compares against baseline)
npm run security-audit-gate

# Update baseline after intentional changes
npm run security-audit-gate -- --update-baseline
```

---

## Rollback

### Vercel Rollback

1. Go to **Vercel Dashboard** → **Deployments**
2. Find the last known good deployment
3. Click **"..."** → **"Promote to Production"**
4. Verify via `/api/ping`

### Database Rollback

Prisma migrations are forward-only. For emergency rollback:

```bash
# 1. Check current migration state
npx prisma migrate status

# 2. If the latest migration is problematic, create a compensating migration
npx prisma migrate dev --create-only --name rollback_xyz

# 3. Edit the migration SQL to reverse the changes
# 4. Apply: npx prisma migrate deploy

# NEVER use `prisma migrate reset` in production
```

### Redis Data

```bash
# Redis data is ephemeral with TTLs. To clear specific data:

# Clear all rate limit data
redis-cli -u "$REDIS_URL" --scan --pattern "rl:*" | xargs redis-cli -u "$REDIS_URL" DEL

# Clear TTS cache (forces re-generation)
redis-cli -u "$REDIS_URL" --scan --pattern "tts:*" | xargs redis-cli -u "$REDIS_URL" DEL

# Clear group tour rooms (disconnects all participants)
redis-cli -u "$REDIS_URL" --scan --pattern "group:*" | xargs redis-cli -u "$REDIS_URL" DEL
```

---

## Security Operations

### Secret Rotation

| Secret | Rotation | Procedure |
|--------|----------|-----------|
| `AUTH_SECRET` | Quarterly | Generate new value, deploy, old JWTs expire naturally per `AUTH_JWT_MAX_AGE` |
| `CRON_SECRET` | Quarterly | Generate new value, update Vercel Cron config simultaneously |
| `STRIPE_WEBHOOK_SECRET` | On suspicion | Rotate in Stripe Dashboard, update env var, deploy |
| `TOTP_ENCRYPTION_KEY` | Annual | Requires re-enrollment of all 2FA users (plan migration) |
| `METRICS_SECRET` | Quarterly | Update env var and monitoring config simultaneously |
| Database password | Quarterly | Update in DB provider and `DATABASE_URL` simultaneously |

### Security Audit Review

```bash
# Weekly: review the security audit snapshot
npm run test:security-audit

# Review output for:
# - New CRITICAL findings (must fix immediately)
# - New HIGH findings (fix within sprint)
# - Trends in MEDIUM/LOW findings

# Monthly: review abuse telemetry
# Check admin dashboard for rate limit violations and top offenders
```

### Incident: Suspected Breach

1. **Rotate all secrets immediately** (see table above)
2. **Review auth audit logs** (`AuthAuditLog` table)
3. **Check Sentry for unusual patterns**
4. **Review rate limit abuse telemetry** for unusual IPs
5. **Check Stripe Dashboard** for unauthorized charges
6. **Invalidate all sessions**: rotate `AUTH_SECRET` (forces re-login)
7. **Notify affected users** if data was exposed

### Webhook Replay After Outage

```bash
# If the app was down and Stripe/Resend retried and gave up:

# 1. Check Stripe webhook event log
# Stripe Dashboard → Webhooks → Events → Filter failed

# 2. Manually replay via admin API
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action":"replay","eventId":"evt_xxx"}' \
  "https://musestream.app/api/admin/billing-webhooks"

# 3. Or replay from Stripe Dashboard
# Click on failed event → "Resend"

# 4. After replay, run drift detection to verify consistency
```
