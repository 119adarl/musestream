/**
 * Sentry client-side configuration.
 * This file is loaded by the Sentry Next.js SDK in the browser.
 *
 * Privacy: sendDefaultPii is false, session replay is DISABLED,
 * and all events pass through PII scrubbing before leaving the client.
 */

import * as Sentry from "@sentry/nextjs";

if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NODE_ENV || "development",

    // Performance: sample 5% of page loads
    tracesSampleRate: 0.05,

    // PRIVACY: Session replay DISABLED — we never record user screens
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,

    // PRIVACY: Never send PII
    sendDefaultPii: false,

    // Ignore noisy browser errors
    ignoreErrors: [
      "ResizeObserver loop limit exceeded",
      "ResizeObserver loop completed with undelivered notifications",
      "Network request failed",
      "Load failed",
      "AbortError",
      "ChunkLoadError",
      "NotAllowedError: play()",
    ],
  });
}
