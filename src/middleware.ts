/**
 * =============================================================================
 * AUTH MIDDLEWARE — Route protection & RBAC enforcement
 * =============================================================================
 *
 * Runs on every request matching the configured paths.
 *
 * Protection levels:
 *   - Public:  /, /auth/*, /api/auth/*, static assets
 *   - Authenticated: /visit/*, /api/session, /api/tour/*
 *   - Admin:  /admin/*, /api/admin/*  (museum_admin+)
 *   - Super:  /api/cron/*             (super_admin or CRON_SECRET)
 *
 * Anonymous visitors can still use the app — the middleware does NOT block
 * unauthenticated access to tour pages. Instead, it attaches identity info
 * to requests so API routes can handle both auth states.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "./lib/auth";

// =============================================================================
// ROUTE CONFIGURATION
// =============================================================================

/** Routes that require authentication (redirect to login if not signed in) */
const PROTECTED_ROUTES = [
  "/settings",
  "/profile",
];

/** Routes that require curator role or above */
const CURATOR_ROUTES = [
  "/api/admin/jobs",
  "/api/admin/onboarding",
];

/** Routes that require museum_admin role or above */
const ADMIN_ROUTES = [
  "/admin",
  "/api/admin",
];

/** Routes that require super_admin role or CRON_SECRET */
const SUPER_ADMIN_ROUTES = [
  "/api/cron",
];

/** Routes that are always public */
const PUBLIC_ROUTES = [
  "/",
  "/auth",
  "/api/auth",
  "/quick",
  "/visit",         // Tour pages are public (anonymous visitors can use them)
  "/api/session",
  "/api/tour",
  "/api/voice",
  "/api/behavior",
  "/api/preferences",
  "/api/qa",
  "/api/museum",
  "/api/webhooks",    // Stripe webhooks (verified by signature, not session)
  "/api/metrics",     // Prometheus metrics (verified by METRICS_SECRET)
  "/api/moderation/report",  // Visitor content reports (rate-limited, no auth required)
  "/museums",       // Museum profile pages (SEO landing pages)
  "/blog",          // Blog pages (content marketing)
  "/sitemap.xml",   // Dynamic sitemap
  "/robots.txt",    // Robots file
  "/_next",
  "/manifest.json",
  "/sw.js",
  "/favicon",
];

// =============================================================================
// ROLE HIERARCHY
// =============================================================================

const ROLE_RANK: Record<string, number> = {
  visitor: 0,
  curator: 1,
  museum_admin: 2,
  super_admin: 3,
};

function hasMinimumRole(userRole: string | undefined, requiredRole: string): boolean {
  const userRank = ROLE_RANK[userRole || "visitor"] ?? -1;
  const requiredRank = ROLE_RANK[requiredRole] ?? 999;
  return userRank >= requiredRank;
}

// =============================================================================
// MIDDLEWARE
// =============================================================================

export default auth(function middleware(request) {
  const { pathname } = request.nextUrl;
  const session = request.auth;

  // ── Always allow public routes ──────────────────────────────────────
  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // ── Super admin / cron routes ───────────────────────────────────────
  if (SUPER_ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
    // Allow cron with secret header
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get("authorization");
    const vercelCron = request.headers.get("x-vercel-cron");

    if (vercelCron) return NextResponse.next();
    if (cronSecret && authHeader === `Bearer ${cronSecret}`) return NextResponse.next();

    // Otherwise require super_admin
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!hasMinimumRole(session.user.role, "super_admin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.next();
  }

  // ── Admin routes ────────────────────────────────────────────────────
  if (ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
    if (!session?.user) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Authentication required" }, { status: 401 });
      }
      return NextResponse.redirect(new URL(`/auth/login?callbackUrl=${pathname}`, request.url));
    }
    if (!hasMinimumRole(session.user.role, "museum_admin")) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
      }
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  // ── Curator routes ──────────────────────────────────────────────────
  if (CURATOR_ROUTES.some((route) => pathname.startsWith(route))) {
    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (!hasMinimumRole(session.user.role, "curator")) {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }
    return NextResponse.next();
  }

  // ── Protected routes (any authenticated user) ───────────────────────
  if (PROTECTED_ROUTES.some((route) => pathname.startsWith(route))) {
    if (!session?.user) {
      return NextResponse.redirect(new URL(`/auth/login?callbackUrl=${pathname}`, request.url));
    }
    return NextResponse.next();
  }

  // ── Default: allow ──────────────────────────────────────────────────
  return NextResponse.next();
});

// =============================================================================
// MATCHER — Only run middleware on relevant paths
// =============================================================================

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt
     * - Public assets in /public
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
