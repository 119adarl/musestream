/**
 * =============================================================================
 * MIDDLEWARE ROUTE RULES — Pure logic, zero external dependencies
 * =============================================================================
 *
 * All route configuration, matching helpers, and RBAC classification live here
 * so they can be unit-tested without pulling in Next.js, Prisma, or NextAuth.
 *
 * Imported by:
 *   - src/middleware.ts (runtime)
 *   - tests/middleware-auth.test.ts (unit tests)
 */

// =============================================================================
// ROUTE CONFIGURATION
// =============================================================================

/** Routes that require authentication (redirect to login if not signed in) */
export const PROTECTED_ROUTES = [
  "/settings",
  "/profile",
  "/api/billing",
  "/history",
];

/** Routes that require curator role or above */
export const CURATOR_ROUTES = [
  "/api/admin/jobs",
  "/api/admin/onboarding",
  "/api/creator",
  "/api/moderation/review",
  "/api/moderation/version",
];

/** Routes that require museum_admin role or above */
export const ADMIN_ROUTES = [
  "/admin",
  "/api/admin",
  "/api/observability",
  "/api/partner",
];

/** Routes that require super_admin role or CRON_SECRET */
export const SUPER_ADMIN_ROUTES = [
  "/api/cron",
];

/**
 * Routes that are always public (prefix-matched).
 * NOTE: "/" is intentionally NOT here — it is handled as an exact match
 * in isPublicRoute() to avoid matching every pathname.
 */
export const PUBLIC_PREFIX_ROUTES = [
  "/auth",
  "/api/auth",
  "/quick",
  "/visit",           // Tour pages are public (anonymous visitors can use them)
  "/api/session",
  "/api/tour",
  "/api/tour-engine",
  "/api/voice",
  "/api/behavior",
  "/api/preferences",
  "/api/qa",
  "/api/museum",
  "/api/webhooks",    // Stripe webhooks (verified by signature, not session)
  "/api/metrics",     // Prometheus metrics (verified by METRICS_SECRET)
  "/api/moderation/report",  // Visitor content reports (rate-limited, no auth required)
  "/api/scan",        // Label OCR / QR anchor scanning (visitor feature)
  "/api/after-dark",  // After-dark / special event detection (visitor feature)
  "/api/fieldtrip",   // Field trip student interactions (visitor feature)
  "/api/multilingual", // Translation & language detection (visitor feature)
  "/api/scholarly",   // Scholarly mode tools (visitor feature)
  "/api/express",     // Express mode session (visitor feature)
  "/api/audio-description", // Audio descriptions for a11y (visitor feature)
  "/api/exhibitions", // Exhibition data (visitor feature)
  "/api/gallery",     // Gallery status / reroute (visitor feature)
  "/api/group",       // Group tour sync (visitor feature)
  "/api/ping",        // Health check endpoint
  "/museums",         // Museum profile pages (SEO landing pages)
  "/blog",            // Blog pages (content marketing)
  "/sitemap.xml",     // Dynamic sitemap
  "/robots.txt",      // Robots file
  "/_next",
  "/manifest.json",
  "/sw.js",
  "/favicon",
];

/** Routes that are public as exact matches only */
export const PUBLIC_EXACT_ROUTES = [
  "/",
];

// =============================================================================
// ROUTE MATCHING HELPERS
// =============================================================================

/**
 * Safe route match: matches exactly OR as a path prefix (route + "/").
 * Prevents "/admin" from matching "/administrator".
 * Prevents "/" from matching every route.
 */
export function matchesRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(route + "/");
}

/** Check if pathname matches any route in the list. */
export function matchesAnyRoute(pathname: string, routes: string[]): boolean {
  return routes.some((route) => matchesRoute(pathname, route));
}

/** Check if a pathname is a public route. */
export function isPublicRoute(pathname: string): boolean {
  if (PUBLIC_EXACT_ROUTES.includes(pathname)) return true;
  return matchesAnyRoute(pathname, PUBLIC_PREFIX_ROUTES);
}

// =============================================================================
// ROUTE CLASSIFICATION
// =============================================================================

export type RouteProtection =
  | "public"
  | "super_admin"
  | "curator"
  | "admin"
  | "protected"
  | "default";

/**
 * Classify a pathname into its protection level.
 * Order matters: more-specific routes must be checked before less-specific.
 * Curator routes (/api/admin/jobs) are checked BEFORE admin routes (/api/admin).
 */
export function classifyRoute(pathname: string): RouteProtection {
  if (isPublicRoute(pathname)) return "public";
  if (matchesAnyRoute(pathname, SUPER_ADMIN_ROUTES)) return "super_admin";
  // Curator routes are sub-paths of admin — check them FIRST
  if (matchesAnyRoute(pathname, CURATOR_ROUTES)) return "curator";
  if (matchesAnyRoute(pathname, ADMIN_ROUTES)) return "admin";
  if (matchesAnyRoute(pathname, PROTECTED_ROUTES)) return "protected";
  return "default";
}

// =============================================================================
// ROLE HIERARCHY
// =============================================================================

export const ROLE_RANK: Record<string, number> = {
  visitor: 0,
  curator: 1,
  museum_admin: 2,
  super_admin: 3,
};

export function hasMinimumRole(userRole: string | undefined, requiredRole: string): boolean {
  const userRank = ROLE_RANK[userRole || "visitor"] ?? -1;
  const requiredRank = ROLE_RANK[requiredRole] ?? 999;
  return userRank >= requiredRank;
}
