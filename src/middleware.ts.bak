/**
 * =============================================================================
 * MIDDLEWARE — Production auth enforcement
 * =============================================================================
 *
 * Route classification:
 *   public      → always allowed (visitor pages, tour APIs, webhooks, static)
 *   protected   → requires authenticated session (settings, profile, billing)
 *   curator     → requires curator role or above
 *   admin       → requires museum_admin role or above
 *   super_admin → requires CRON_SECRET header, x-vercel-cron, or super_admin session
 *   default     → pass-through (unclassified pages like /about, /pricing)
 *                  Individual route handlers use defense-in-depth guards
 *                  from src/lib/auth/route-guards.ts for additional protection.
 *
 * Environment:
 *   MIDDLEWARE_MODE=passthrough  → skip all auth checks (local dev without DB)
 *   MIDDLEWARE_MODE=enforced     → full auth enforcement (default)
 *   AUTH_SECRET                  → required for JWT verification in enforced mode
 *   CRON_SECRET                  → required for cron route authentication
 *
 * Defense-in-depth:
 *   This middleware is the FIRST layer. Route handlers ALSO use guards from
 *   src/lib/auth/route-guards.ts (requireAdmin, requireCron, etc.) so that
 *   even if middleware is misconfigured, routes remain protected.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  classifyRoute,
  hasMinimumRole,
  type RouteProtection,
} from "@/lib/middleware-rules";
import { env } from "@/lib/env";

const FAILURE_CODES_MW = {
  AUTH_REQUIRED: "MW.AUTH_REQUIRED",
  INSUFFICIENT_ROLE: "MW.INSUFFICIENT_ROLE",
  CRON_AUTH_FAILED: "MW.CRON_AUTH_FAILED",
} as const;

// =============================================================================
// SECURITY HEADERS (applied to all responses)
// =============================================================================

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(self), geolocation=(self)",
};

function applySecurityHeaders(response: NextResponse): NextResponse {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

// =============================================================================
// ERROR RESPONSES
// =============================================================================

function jsonError(
  message: string,
  status: number,
  detail?: string,
  failureCode?: string,
): NextResponse {
  const body: Record<string, unknown> = { error: message };
  if (detail) body.detail = detail;
  if (failureCode) {
    body.failureEvent = {
      failureCode,
      step: "middleware",
      httpStatus: status,
      userMessage: message,
      timestamp: new Date().toISOString(),
    };
  }
  return applySecurityHeaders(
    NextResponse.json(body, { status }),
  );
}

function redirectToLogin(request: NextRequest): NextResponse {
  const loginUrl = new URL("/auth/login", request.url);
  loginUrl.searchParams.set("callbackUrl", request.nextUrl.pathname);
  return applySecurityHeaders(NextResponse.redirect(loginUrl));
}

function redirectToHome(request: NextRequest): NextResponse {
  return applySecurityHeaders(NextResponse.redirect(new URL("/", request.url)));
}

// =============================================================================
// CRON ROUTE HANDLER
// =============================================================================

/**
 * Authenticate cron routes. Checks in order:
 *   1. x-vercel-cron header (set automatically by Vercel platform)
 *   2. Authorization: Bearer <CRON_SECRET>
 *   3. Authenticated session with super_admin role
 *
 * If CRON_SECRET is not configured, only Vercel cron header or super_admin
 * session will work (API key auth is disabled entirely, not weakened).
 */
async function handleCronRoute(request: NextRequest): Promise<NextResponse> {
  // 1. Vercel cron header (trusted — set by the platform, not the client)
  if (request.headers.get("x-vercel-cron")) {
    return applySecurityHeaders(NextResponse.next());
  }

  // 2. CRON_SECRET bearer token
  const cronSecret = env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader === `Bearer ${cronSecret}`) {
      return applySecurityHeaders(NextResponse.next());
    }
  }

  // 3. super_admin session fallback
  const token = await getToken({
    req: request,
    secret: env.AUTH_SECRET,
  });

  if (token && token.role === "super_admin") {
    return applySecurityHeaders(NextResponse.next());
  }

  // Nothing matched
  return jsonError(
    "Authentication required",
    401,
    "Provide CRON_SECRET via Authorization header, x-vercel-cron header, or super_admin session.",
    FAILURE_CODES_MW.CRON_AUTH_FAILED,
  );
}

// =============================================================================
// MAIN MIDDLEWARE
// =============================================================================

export default async function middleware(request: NextRequest) {
  // ── Passthrough mode (local dev without DB) ───────────────────────────
  if (env.MIDDLEWARE_MODE === "passthrough") {
    return applySecurityHeaders(NextResponse.next());
  }

  const pathname = request.nextUrl.pathname;
  const classification: RouteProtection = classifyRoute(pathname);

  // ── Public routes — no auth required ──────────────────────────────────
  if (classification === "public") {
    return applySecurityHeaders(NextResponse.next());
  }

  // ── Default (unclassified) routes — pass through ──────────────────────
  // These are pages like /about, /pricing, and API routes that rely on
  // defense-in-depth guards within their handlers.
  if (classification === "default") {
    return applySecurityHeaders(NextResponse.next());
  }

  // ── Super admin / cron routes — special auth (CRON_SECRET or session) ─
  if (classification === "super_admin") {
    return handleCronRoute(request);
  }

  // ── All remaining routes require a valid session ──────────────────────
  const token = await getToken({
    req: request,
    secret: env.AUTH_SECRET,
  });

  if (!token) {
    // No session — redirect pages to login, return 401 for APIs
    if (pathname.startsWith("/api/")) {
      return jsonError("Authentication required", 401, undefined, FAILURE_CODES_MW.AUTH_REQUIRED);
    }
    return redirectToLogin(request);
  }

  const userRole = (token.role as string) || "visitor";

  // ── Protected routes — any authenticated user ─────────────────────────
  if (classification === "protected") {
    return applySecurityHeaders(NextResponse.next());
  }

  // ── Curator routes — require curator+ ─────────────────────────────────
  if (classification === "curator") {
    if (!hasMinimumRole(userRole, "curator")) {
      if (pathname.startsWith("/api/")) {
        return jsonError(
          "Insufficient permissions",
          403,
          `Required role: curator. Current role: ${userRole}.`,
          FAILURE_CODES_MW.INSUFFICIENT_ROLE,
        );
      }
      return redirectToHome(request);
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // ── Admin routes — require museum_admin+ ──────────────────────────────
  if (classification === "admin") {
    if (!hasMinimumRole(userRole, "museum_admin")) {
      if (pathname.startsWith("/api/")) {
        return jsonError(
          "Insufficient permissions",
          403,
          `Required role: museum_admin. Current role: ${userRole}.`,
          FAILURE_CODES_MW.INSUFFICIENT_ROLE,
        );
      }
      return redirectToHome(request);
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // ── Fallback (should not reach here) ──────────────────────────────────
  return applySecurityHeaders(NextResponse.next());
}

// =============================================================================
// MATCHER — run middleware on all routes except static files
// =============================================================================

export const runtime = "nodejs";

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
