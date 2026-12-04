/**
 * =============================================================================
 * SENTRY — Error tracking & performance monitoring
 * =============================================================================
 *
 * Production error tracking with:
 *   - Automatic unhandled error capture
 *   - Performance transactions for API routes
 *   - Custom breadcrumbs for tour pipeline stages
 *   - PII scrubbing (strip emails, IPs, user content)
 *   - Source maps for readable stack traces
 *
 * Privacy:
 *   - beforeSend hook strips all PII from error payloads
 *   - IP addresses are NEVER sent (sendDefaultPii: false)
 *   - User IDs are hashed before attachment
 *   - Request bodies are NEVER captured
 *   - No session replay, no screen recording
 *
 * Environment variables:
 *   SENTRY_DSN              — Sentry DSN (https://xxx@o123.ingest.sentry.io/456)
 *   SENTRY_ENVIRONMENT      — "production" | "staging" | "development"
 *   SENTRY_RELEASE          — Git SHA or version tag
 *   SENTRY_TRACES_SAMPLE_RATE — Performance sampling (default: 0.1 = 10%)
 */

import * as Sentry from "@sentry/nextjs";
import { privacyHash, scrubPII } from "../planner/observability-quality-telemetry";
import { env } from "@/lib/env";

// =============================================================================
// INITIALIZATION
// =============================================================================

let isInitialized = false;

export function initSentry(): void {
  if (isInitialized) return;
  if (!env.SENTRY_DSN) {
    console.log("[Sentry] No DSN configured — error tracking disabled");
    return;
  }

  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || "development",
    release: env.SENTRY_RELEASE,

    // Performance monitoring — sample 10% of transactions in production
    tracesSampleRate: env.SENTRY_TRACES_SAMPLE_RATE,

    // PRIVACY: Never send PII
    sendDefaultPii: false,

    // Request bodies (may contain user content) are never sent: the SDK has
    // no init-level switch for this, so scrubSentryEvent() below deletes
    // request.data, headers, cookies and env from every event.

    // PII scrubbing hook — runs on EVERY event before it leaves the client
    beforeSend(event) {
      return scrubSentryEvent(event);
    },

    // Breadcrumb filter — remove potentially sensitive breadcrumbs
    beforeBreadcrumb(breadcrumb) {
      // Strip fetch breadcrumbs that might contain auth headers
      if (breadcrumb.category === "fetch" && breadcrumb.data) {
        delete breadcrumb.data.request_body;
        delete breadcrumb.data.response_body;
        // Redact auth headers
        if (breadcrumb.data.headers) {
          delete breadcrumb.data.headers;
        }
      }

      // Strip console breadcrumbs that might contain user data
      if (breadcrumb.category === "console" && breadcrumb.message) {
        breadcrumb.message = scrubPII(breadcrumb.message);
      }

      return breadcrumb;
    },

    // Ignore common non-actionable errors
    ignoreErrors: [
      "ResizeObserver loop limit exceeded",
      "ResizeObserver loop completed with undelivered notifications",
      "Network request failed",
      "Load failed",
      "AbortError",
      "ChunkLoadError",
      "Loading CSS chunk",
      "NotAllowedError: play()",
      // Rate limit responses are expected, not errors
      "429",
    ],

    // Integrations
    integrations: [
      Sentry.extraErrorDataIntegration({ depth: 3 }),
    ],
  });

  isInitialized = true;
}

// =============================================================================
// PII SCRUBBING FOR SENTRY EVENTS
// =============================================================================

function scrubSentryEvent(event: Sentry.ErrorEvent): Sentry.ErrorEvent | null {
  // 1. Anonymize user identity
  if (event.user) {
    event.user = {
      id: event.user.id ? privacyHash(String(event.user.id)) : undefined,
      // Strip everything else — no email, no username, no IP
    };
  }

  // 2. Remove IP addresses from all contexts
  if (event.request) {
    delete event.request.headers;
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.env;
    // Keep URL but redact query params that might contain PII
    if (event.request.url) {
      try {
        const url = new URL(event.request.url);
        const sensitiveParams = ["email", "token", "key", "secret", "password"];
        for (const param of sensitiveParams) {
          if (url.searchParams.has(param)) {
            url.searchParams.set(param, "[REDACTED]");
          }
        }
        event.request.url = url.toString();
      } catch {
        // URL parse error — keep as-is
      }
    }
  }

  // 3. Scrub PII from error messages
  if (event.message) {
    event.message = scrubPII(event.message);
  }

  // 4. Scrub exception messages
  if (event.exception?.values) {
    for (const ex of event.exception.values) {
      if (ex.value) {
        ex.value = scrubPII(ex.value);
      }
    }
  }

  // 5. Scrub breadcrumb messages
  if (event.breadcrumbs) {
    for (const bc of event.breadcrumbs) {
      if (bc.message) {
        bc.message = scrubPII(bc.message);
      }
    }
  }

  return event;
}

// =============================================================================
// HELPERS — Use these throughout the codebase
// =============================================================================

/**
 * Capture an error with context. User ID is automatically hashed.
 */
export function captureError(error: Error, context?: {
  userId?: string;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}): void {
  if (!isInitialized) {
    console.error("[Sentry] Not initialized:", error.message);
    return;
  }

  Sentry.withScope((scope) => {
    if (context?.userId) {
      scope.setUser({ id: privacyHash(context.userId) });
    }
    if (context?.tags) {
      for (const [key, value] of Object.entries(context.tags)) {
        scope.setTag(key, value);
      }
    }
    if (context?.extra) {
      for (const [key, value] of Object.entries(context.extra)) {
        scope.setExtra(key, value);
      }
    }
    Sentry.captureException(error);
  });
}

/**
 * Start a performance transaction for an API route or operation.
 */
export function startTransaction(name: string, op: string): Sentry.Span | undefined {
  if (!isInitialized) return undefined;
  return Sentry.startInactiveSpan({ name, op });
}

/**
 * Add a breadcrumb for tour pipeline stages.
 */
export function addBreadcrumb(params: {
  category: string;
  message: string;
  level?: Sentry.SeverityLevel;
  data?: Record<string, unknown>;
}): void {
  if (!isInitialized) return;
  Sentry.addBreadcrumb({
    category: params.category,
    message: params.message,
    level: params.level || "info",
    data: params.data,
  });
}

/**
 * Set the current user for error context. Always hashed.
 */
export function setUser(userId: string | null): void {
  if (!isInitialized) return;
  if (userId) {
    Sentry.setUser({ id: privacyHash(userId) });
  } else {
    Sentry.setUser(null);
  }
}
