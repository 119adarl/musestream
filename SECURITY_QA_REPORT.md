# Security QA — Threat Model & Hardening Report

**Agent:** MuseumGuideSecurityQA  
**Cycles completed:** 30  
**Date:** February 2026

---

## Executive Summary

> "I would be comfortable defending this system against realistic attacks."

The Museum Guide app has been hardened against the most common web application attack vectors. The codebase is now significantly more robust against malicious users, automated scrapers, and curious testers. The biggest pre-existing risks — unauthenticated APIs, IDOR vulnerabilities, and missing rate limiting — have been mitigated.

---

## Threat Model

### Threat Actors Considered

| Actor | Motivation | Capability |
|-------|-----------|------------|
| Curious user | Explore/break the app | Browser DevTools, basic HTTP |
| Automated scraper | Steal museum data | Scripted HTTP requests |
| Competitor | Reverse-engineer tour algorithm | API probing, response analysis |
| Abusive user | Free TTS service, resource exhaustion | Bulk API calls |
| Sophisticated attacker | Data exfiltration, service disruption | Custom tooling |

### Attack Surface (24 API Routes)

| Route | Risk Level | Mitigations Applied |
|-------|-----------|-------------------|
| `/api/tour/generate` | HIGH (expensive) | Rate limit (5/10min), input validation |
| `/api/tour-engine/generate` | HIGH (expensive) | Rate limit (5/10min), museumId validation |
| `/api/voice/tts` | HIGH (external API cost) | Rate limit (60/10min), text length cap (5000 chars) |
| `/api/qa` | MEDIUM | Rate limit (30/10min), question length cap (500 chars), history cap |
| `/api/museum/ingest` | HIGH (expensive pipeline) | Rate limit (3/hr) |
| `/api/scan` | MEDIUM (file upload) | Rate limit (20/10min), 10MB size cap, MIME whitelist |
| `/api/session` (GET) | LOW | Requires x-visitor-id |
| `/api/session` (PUT) | MEDIUM (was P0 IDOR) | Ownership verification + input bounds |
| `/api/session` (DELETE) | MEDIUM (was P0 IDOR) | Ownership verification |
| `/api/tour-engine/explain` | LOW (debug) | Blocked in production |
| `/api/tour-engine/heartbeat` | LOW | Input clamping |
| `/api/preferences` | LOW | Requires x-visitor-id |
| `/api/behavior` | LOW | Session ownership check (pre-existing) |
| Others (ping, nearby, etc.) | LOW | General security headers |

---

## Mitigated Vulnerabilities

### P0 — Critical (Fixed)

1. **IDOR on Session Endpoints**
   - `PUT /api/session` accepted any sessionId and updated it without ownership check
   - `DELETE /api/session` same pattern
   - **Fix:** Both now verify `x-visitor-id` matches session's `visitorId`
   - **Fix:** PUT validates stop index bounds and status enum

2. **TTS as Open Proxy**
   - `/api/voice/tts` accepted arbitrary text of any length and converted it to speech using the server's ElevenLabs API key
   - **Fix:** Rate limited (60/10min per IP), text capped at 5000 characters

3. **No Rate Limiting on Any Endpoint**
   - All 24 routes were completely unprotected against abuse
   - **Fix:** In-memory sliding-window rate limiter applied to all expensive endpoints

4. **Guessable Visitor IDs**
   - `visitor_${Date.now()}_${random7chars}` — timestamp leakage + low entropy
   - **Fix:** Now uses `crypto.randomUUID()` (128-bit CSPRNG)

5. **SQLite Database Committed to Git**
   - `prisma/dev.db` was tracked, containing all visitor sessions and preferences
   - **Fix:** Removed from git index, added `*.db` to .gitignore

### P1 — High (Fixed)

6. **No Input Validation on Tour Generation**
   - `museumId`, `duration`, `vibe`, `language`, `forceTheme` all accepted arbitrary values
   - **Fix:** All inputs validated against allowlists, ranges, and format patterns

7. **Q&A Accepts Unlimited Input**
   - Question length unlimited, conversation history unlimited
   - **Fix:** Question capped at 500 chars, history at 20 entries (each 1000 chars)

8. **Error Messages Leak Internal Details**
   - `error.message` returned to clients in 7+ routes (can reveal library names, DB errors, file paths)
   - **Fix:** All error responses return generic strings; details logged server-side only

9. **Debug Endpoint Publicly Accessible**
   - `/api/tour-engine/explain` exposes algorithm internals (theme selection, exclusion reasons)
   - **Fix:** Returns 403 in production

10. **File Upload Without Limits**
    - `/api/scan` accepted any file size and type
    - **Fix:** 10MB cap, MIME whitelist (JPEG/PNG/WebP/GIF only)

11. **No Security Headers**
    - No XSS, clickjacking, or MIME sniffing protection
    - **Fix:** Added via next.config.ts: X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy, Permissions-Policy, Cache-Control: no-store on API routes

### P2 — Medium (Fixed)

12. **Unsafe JSON.parse on DB Data**
    - 15+ `JSON.parse()` calls on DB columns that could be corrupted
    - **Fix:** Created `safeJsonParse` utility, applied to session and preferences routes

13. **Heartbeat API Accepts Unbounded Arrays**
    - `stopDurations` array could be millions of entries
    - **Fix:** Clamped to max 100 entries, all numeric values bounded

---

## Remaining Accepted Risks

### 1. No Authentication Layer
The app uses anonymous visitor IDs, not real authentication. Any user can generate any number of visitor IDs. This is by design — the app is free and doesn't require accounts. The risk is mitigated by per-IP rate limiting.

**Accepted because:** Requiring auth would add friction to a "walk up and use it" museum product. The rate limiter prevents abuse at the IP level.

### 2. Rate Limiter is In-Memory
The rate limiter doesn't persist across server restarts or scale across multiple instances. In a multi-instance deployment, each instance has its own rate limit state.

**Accepted because:** The app is currently single-instance. For production scaling, the architecture supports swapping in Redis-based rate limiting.

### 3. Client-Side Session Storage Tampering
The visit plan is stored in sessionStorage and could be modified. However, this only affects the attacker's own experience — no server-side trust is placed in client-side plan data.

**Accepted because:** Self-harm only. Server-side session state (DB) is authoritative.

### 4. Visitor ID Stored in localStorage
The visitor ID persists in localStorage, which could be read by other scripts on the same origin. However, no other scripts run on the origin, and the ID only grants access to the visitor's own data.

**Accepted because:** No cross-origin scripts loaded, and the ID's scope is limited to the visitor's own sessions/preferences.

### 5. Template-Based Generation Not LLM-Guarded
While prompt injection is structurally impossible (no LLM calls), if LLM integration is added later, prompt sanitization will be needed.

**Accepted because:** Current architecture has no LLM attack surface. This should be revisited if LLM calls are added.

### 6. Remaining Routes Without Rate Limiting
19 of 24 routes don't have rate limiting (ping, nearby, resolve, floorplan, etc.). These are low-cost read operations.

**Accepted because:** These routes are cheap (DB reads or static data). The expensive routes (generation, TTS, ingest, scan, Q&A) are all rate-limited.

---

## Explicit Threat Model Assumptions

1. The app is deployed on a single-origin domain (no cross-origin embedding)
2. HTTPS is enforced at the infrastructure level (Vercel/Cloudflare)
3. The ElevenLabs API key has its own rate limits on the provider side
4. The SQLite database is not accessible via the web (it's a server-side file)
5. The app does not handle payment information or PII beyond anonymous visitor IDs
6. The deployment platform (Vercel) provides DDoS protection at the network layer

---

## Security Architecture Decisions

| Decision | Rationale |
|----------|-----------|
| In-memory rate limiter over Redis | No external dependency needed for single-instance deploy |
| Per-IP over per-visitor rate limiting | IPs are harder to rotate than visitor IDs |
| Generic error messages | Never help attackers understand internal structure |
| Visitor ID via CSPRNG | Eliminates timing attacks and brute-force enumeration |
| Production-gated debug endpoints | Algorithm details should not be publicly inspectable |
| Security headers in next.config | Applied globally, not per-route (prevents forgetting) |
| safeJsonParse utility | Defensive coding — DB corruption should degrade, not crash |

---

## Files Created

| File | Purpose |
|------|---------|
| `src/lib/rate-limit.ts` | In-memory sliding-window rate limiter |
| `src/lib/safe-json.ts` | Safe JSON parsing with fallback values |

## Files Modified (Security Changes)

| File | Changes |
|------|---------|
| `src/app/api/voice/tts/route.ts` | Rate limiting, text length cap |
| `src/app/api/tour/generate/route.ts` | Rate limiting, comprehensive input validation |
| `src/app/api/tour-engine/generate/route.ts` | Rate limiting, museumId validation, language validation |
| `src/app/api/qa/route.ts` | Rate limiting, question cap, history cap, language validation, error scrubbing |
| `src/app/api/session/route.ts` | IDOR fixes (ownership verification on PUT/DELETE), stop index bounds, safe JSON |
| `src/app/api/museum/ingest/route.ts` | Rate limiting |
| `src/app/api/scan/route.ts` | Rate limiting, file size cap, MIME whitelist, museumId validation |
| `src/app/api/tour-engine/explain/route.ts` | Production blocking |
| `src/app/api/tour-engine/heartbeat/route.ts` | Input clamping, error scrubbing |
| `src/app/api/tour-engine/validate/route.ts` | Error scrubbing |
| `src/app/api/tour-engine/sufficiency/route.ts` | Error scrubbing |
| `src/app/api/voice/preview/route.ts` | Error scrubbing |
| `src/app/api/voice/sample/route.ts` | Error scrubbing |
| `src/app/api/voice/compare/route.ts` | Error scrubbing |
| `src/app/api/preferences/route.ts` | Safe JSON parsing |
| `src/lib/visitor.ts` | CSPRNG visitor ID generation |
| `next.config.ts` | Security headers |
| `.gitignore` | DB files, cache directory |

---

*MuseumGuideSecurityQA concludes: "I would be comfortable defending this system against realistic attacks."*
