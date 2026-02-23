/**
 * =============================================================================
 * SECURITY HEADERS — Centralized header configuration
 * =============================================================================
 *
 * All security headers (CSP, Permissions-Policy, X-Frame-Options, etc.)
 * are defined here as pure data so they can be:
 *   1. Consumed by next.config.ts (runtime)
 *   2. Unit-tested without spinning up Next.js
 *
 * Key decisions:
 *   - Camera access is restricted to routes that need it (/visit, /quick, /start)
 *     via route-specific Permissions-Policy overrides.
 *   - CSP uses 'strict-dynamic' with 'unsafe-inline' fallback for Next.js
 *     inline scripts (which are hash/nonce-protected by Next's own runtime).
 *   - connect-src allows Sentry, PostHog, Stripe, and self (API calls).
 *   - img-src allows Wikimedia, Unsplash, and data: URIs (base64 thumbnails).
 *   - media-src allows self + blob: (TTS audio playback from Edge TTS).
 *   - No 'unsafe-eval' anywhere.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export interface SecurityHeader {
  key: string;
  value: string;
}

export interface HeaderRule {
  source: string;
  headers: SecurityHeader[];
}

// =============================================================================
// CSP DIRECTIVES
// =============================================================================

/**
 * Build the Content-Security-Policy header value.
 *
 * Next.js App Router automatically adds nonces to inline scripts when CSP
 * is configured. We use 'unsafe-inline' as a fallback for browsers that
 * don't support 'strict-dynamic', and for style tags that Tailwind/Next
 * injects at build time.
 *
 * Reference: https://nextjs.org/docs/app/building-your-application/configuring/content-security-policy
 */
export function buildCSPValue(): string {
  if (process.env.NODE_ENV === "development") {
    return "";
  }

  const directives: Record<string, string> = {
    "default-src": "'self'",

    // Scripts: self + Next.js inline + strict-dynamic for chunk loading
    // 'unsafe-inline' is ignored by browsers that support 'strict-dynamic',
    // but acts as a fallback for older browsers.
    "script-src": "'self' 'unsafe-inline' 'strict-dynamic' https:",

    // Styles: self + inline (Tailwind CSS-in-JS, Next.js style injection)
    "style-src": "'self' 'unsafe-inline' https://fonts.googleapis.com",

    // Images: self + CDNs + data: (base64 thumbnails, favicons)
    "img-src":
      "'self' data: blob: https://images.unsplash.com https://upload.wikimedia.org https://commons.wikimedia.org",

    // Fonts: self + Google Fonts
    "font-src": "'self' https://fonts.gstatic.com",

    // API calls, WebSocket, EventSource
    "connect-src": [
      "'self'",
      "https://*.sentry.io",        // Sentry error reporting
      "https://*.posthog.com",       // PostHog analytics
      "https://api.stripe.com",      // Stripe billing
      "https://*.ingest.sentry.io",  // Sentry ingest
    ].join(" "),

    // Media: self + blob: for TTS audio playback (Edge TTS returns audio blobs)
    "media-src": "'self' blob:",

    // Workers: self + blob: for service worker and audio worklets
    "worker-src": "'self' blob:",

    // No frames allowed (matches X-Frame-Options: DENY)
    "frame-src": "'none'",

    // Forms only submit to self (prevents form hijacking)
    "form-action": "'self'",

    // Only allow self as a frame ancestor (prevents clickjacking)
    "frame-ancestors": "'none'",

    // <base> tag restriction (prevents base-tag hijacking)
    "base-uri": "'self'",

    // Block all <object>, <embed>, <applet>
    "object-src": "'none'",

    // Upgrade HTTP to HTTPS in production
    "upgrade-insecure-requests": "",
  };

  return Object.entries(directives)
    .map(([key, value]) => (value ? `${key} ${value}` : key))
    .join("; ");
}

// =============================================================================
// PERMISSIONS POLICY
// =============================================================================

/**
 * Restrictive Permissions-Policy for most routes.
 * Camera is blocked; microphone and geolocation are allowed on self.
 */
export const PERMISSIONS_POLICY_DEFAULT = [
  "camera=()",                  // Blocked on most pages
  "microphone=(self)",          // Voice input (Q&A button)
  "geolocation=(self)",         // Location awareness
  "interest-cohort=()",         // Block FLoC
  "browsing-topics=()",         // Block Topics API
  "payment=(self)",             // Stripe payment flows
  "usb=()",                     // Not needed
  "bluetooth=()",               // Not needed
  "serial=()",                  // Not needed
  "hid=()",                     // Not needed
  "ambient-light-sensor=()",    // Not needed
  "accelerometer=(self)",       // AR navigation (compass)
  "gyroscope=(self)",           // AR navigation
  "magnetometer=(self)",        // AR navigation (compass)
].join(", ");

/**
 * Permissive Permissions-Policy for scan/visit/start routes.
 * Camera is allowed for label scanning, QR scanning, and AR navigation.
 */
export const PERMISSIONS_POLICY_CAMERA = [
  "camera=(self)",              // Label scan, QR scan, AR camera
  "microphone=(self)",          // Voice input
  "geolocation=(self)",         // Location awareness
  "interest-cohort=()",         // Block FLoC
  "browsing-topics=()",         // Block Topics API
  "payment=(self)",             // Stripe payment flows
  "usb=()",
  "bluetooth=()",
  "serial=()",
  "hid=()",
  "ambient-light-sensor=()",
  "accelerometer=(self)",       // AR navigation
  "gyroscope=(self)",           // AR navigation
  "magnetometer=(self)",        // AR navigation
].join(", ");

// =============================================================================
// COMMON HEADERS (applied to all routes)
// =============================================================================

export const COMMON_SECURITY_HEADERS: SecurityHeader[] = [
  // Prevent clickjacking
  { key: "X-Frame-Options", value: "DENY" },
  // Prevent MIME-type sniffing
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Control referrer leaks
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Speed up external DNS resolution
  { key: "X-DNS-Prefetch-Control", value: "on" },
  // CSP (disabled in development — Turbopack scripts don't carry nonces)
  ...(buildCSPValue() ? [{ key: "Content-Security-Policy", value: buildCSPValue() }] : []),
];

// =============================================================================
// ROUTE-SPECIFIC HEADER RULES (exported for next.config.ts)
// =============================================================================

/**
 * Routes where camera access is needed.
 * These are the only pages that get camera=(self) in Permissions-Policy.
 */
export const CAMERA_ROUTES = [
  "/visit/:path*",
  "/quick/:path*",
  "/start/:path*",
];

/**
 * Build the full list of header rules for next.config.ts headers().
 * Each rule specifies a route pattern and its headers.
 */
export function buildHeaderRules(): HeaderRule[] {
  return [
    // ── Global: all routes get security headers + restrictive permissions ──
    {
      source: "/(.*)",
      headers: [
        ...COMMON_SECURITY_HEADERS,
        { key: "Permissions-Policy", value: PERMISSIONS_POLICY_DEFAULT },
      ],
    },

    // ── Camera routes: override Permissions-Policy to allow camera ─────────
    // These MUST come after the global rule so Next.js merges/overrides them.
    ...CAMERA_ROUTES.map((source) => ({
      source,
      headers: [
        { key: "Permissions-Policy", value: PERMISSIONS_POLICY_CAMERA },
      ],
    })),

    // ── API routes: no caching, security headers ──────────────────────────
    {
      source: "/api/(.*)",
      headers: [
        { key: "Cache-Control", value: "no-store, max-age=0" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    },

    // ── Static assets: aggressive caching ─────────────────────────────────
    {
      source: "/_next/static/(.*)",
      headers: [
        { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
      ],
    },

    // ── Font files: long cache ────────────────────────────────────────────
    {
      source: "/fonts/(.*)",
      headers: [
        { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
      ],
    },

    // ── ISR pages: stale-while-revalidate ─────────────────────────────────
    {
      source: "/museums/(.*)",
      headers: [
        { key: "Cache-Control", value: "public, s-maxage=3600, stale-while-revalidate=86400" },
      ],
    },

    // ── City landing pages ────────────────────────────────────────────────
    {
      source: "/:slug*-museum-tours",
      headers: [
        { key: "Cache-Control", value: "public, s-maxage=21600, stale-while-revalidate=86400" },
      ],
    },

    // ── Blog pages ────────────────────────────────────────────────────────
    {
      source: "/blog/(.*)",
      headers: [
        { key: "Cache-Control", value: "public, s-maxage=14400, stale-while-revalidate=86400" },
      ],
    },
  ];
}

// =============================================================================
// HELPERS (exported for testing)
// =============================================================================

/**
 * Parse a Permissions-Policy header value into a map of feature → value.
 * e.g. "camera=(self), microphone=()" → { camera: "(self)", microphone: "()" }
 */
export function parsePermissionsPolicy(value: string): Record<string, string> {
  const result: Record<string, string> = {};
  // Split on ", " but handle the fact that values can contain spaces
  const parts = value.split(/,\s*/);
  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx > 0) {
      const feature = part.slice(0, eqIdx).trim();
      const val = part.slice(eqIdx + 1).trim();
      result[feature] = val;
    }
  }
  return result;
}

/**
 * Parse a CSP header into a map of directive → value.
 * e.g. "default-src 'self'; script-src 'self'" → { "default-src": "'self'", ... }
 */
export function parseCSP(value: string): Record<string, string> {
  const result: Record<string, string> = {};
  const directives = value.split(/;\s*/);
  for (const dir of directives) {
    const spaceIdx = dir.indexOf(" ");
    if (spaceIdx > 0) {
      const name = dir.slice(0, spaceIdx).trim();
      const val = dir.slice(spaceIdx + 1).trim();
      result[name] = val;
    } else if (dir.trim()) {
      // Valueless directives like "upgrade-insecure-requests"
      result[dir.trim()] = "";
    }
  }
  return result;
}

/**
 * Find which header rules match a given pathname.
 * Uses simplified Next.js route matching (not the full matcher syntax).
 */
export function findMatchingRules(pathname: string, rules: HeaderRule[]): HeaderRule[] {
  return rules.filter((rule) => {
    const pattern = rule.source
      // Convert Next.js patterns to regex
      .replace(/\(\.?\*\)/g, ".*")     // (.*) or (.*) → .*
      .replace(/:path\*/g, ".*")        // :path* → .*
      .replace(/:slug\*/g, "[^/]*")     // :slug* → [^/]*
      .replace(/:\w+/g, "[^/]+");       // :param → [^/]+

    const regex = new RegExp(`^${pattern}$`);
    return regex.test(pathname);
  });
}

/**
 * Resolve the effective headers for a given pathname.
 * Later rules override earlier rules for the same header key.
 */
export function resolveHeaders(pathname: string, rules: HeaderRule[]): Record<string, string> {
  const matching = findMatchingRules(pathname, rules);
  const result: Record<string, string> = {};
  for (const rule of matching) {
    for (const header of rule.headers) {
      result[header.key] = header.value;
    }
  }
  return result;
}
