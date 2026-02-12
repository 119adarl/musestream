/**
 * =============================================================================
 * AUTH MIDDLEWARE — Route protection & RBAC enforcement
 * =============================================================================
 *
 * Runs on every request matching the configured paths.
 *
 * Protection levels:
 *   - Public:  /, /auth/*, /api/auth/*, static assets
 *   - Authenticated: /settings, /profile
 *   - Curator: /api/admin/jobs, /api/admin/onboarding (curator+)
 *   - Admin:  /admin/*, /api/admin/*  (museum_admin+)
 *   - Super:  /api/cron/*             (super_admin or CRON_SECRET)
 *
 * Anonymous visitors can still use the app — the middleware does NOT block
 * unauthenticated access to tour pages. Instead, it attaches identity info
 * to requests so API routes can handle both auth states.
 *
 * IMPORTANT: Route checks use matchesRoute() for safe prefix matching.
 * The "/" root is an exact match — it must NOT prefix-match all routes.
 * More-specific routes (curator) are checked BEFORE less-specific (admin).
 *
 * All route configuration, matching, and RBAC logic lives in
 * src/lib/middleware-rules.ts (pure functions, testable without Next.js/Prisma).
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "./lib/auth";
import { classifyRoute, hasMinimumRole } from "./lib/middleware-rules";

// =============================================================================
// MIDDLEWARE
// =============================================================================

export default auth(function middleware(request) {
  const { pathname } = request.nextUrl;
  const session = request.auth;
  const protection = classifyRoute(pathname);

  // ── Always allow public routes ──────────────────────────────────────
  if (protection === "public") {
    return NextResponse.next();
  }

  // ── Super admin / cron routes ───────────────────────────────────────
  if (protection === "super_admin") {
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

  // ── Curator routes (checked BEFORE admin — more specific) ──────────
  if (protection === "curator") {
    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (!hasMinimumRole(session.user.role, "curator")) {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }
    return NextResponse.next();
  }

  // ── Admin routes ────────────────────────────────────────────────────
  if (protection === "admin") {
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

  // ── Protected routes (any authenticated user) ───────────────────────
  if (protection === "protected") {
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
