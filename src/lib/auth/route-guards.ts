/**
 * =============================================================================
 * API ROUTE GUARDS — Defense-in-depth auth checks for route handlers
 * =============================================================================
 *
 * These guards provide handler-level authorization that runs INSIDE each
 * API route, independent of the edge middleware. This ensures that even if
 * middleware is misconfigured, bypassed, or disabled during development,
 * sensitive routes remain protected.
 *
 * HTTP semantics:
 *   401 Unauthorized   — No valid authentication provided (no session, no key)
 *   403 Forbidden      — Authenticated but insufficient permissions
 *
 * Usage:
 *   const admin = await requireAdmin();
 *   // admin is guaranteed to have museum_admin+ role
 *
 *   const result = await requireCron(request);
 *   // result is guaranteed to have valid CRON_SECRET or super_admin session
 *
 * All guards return an object on success or a NextResponse error on failure.
 * Use the pattern:
 *
 *   const guard = await requireAdmin();
 *   if (guard instanceof NextResponse) return guard; // 401 or 403
 *   // guard.userId, guard.role, etc. are safe to use
 *
 * =============================================================================
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { can, isRoleAtLeast } from "@/lib/auth/rbac";
import { env } from "@/lib/env";
import type { UserRole, Permission } from "@/lib/auth/rbac";

// =============================================================================
// TYPES
// =============================================================================

export interface AuthedUser {
  userId: string;
  role: UserRole;
  isSuperAdmin: boolean;
}

export interface AuthedAdmin extends AuthedUser {
  /** museum_admin or super_admin */
  isSuperAdmin: boolean;
}

export interface CronAuth {
  method: "cron_secret" | "vercel_cron" | "super_admin";
}

// =============================================================================
// ERROR RESPONSES
// =============================================================================

/** 401 — No valid authentication provided */
export function unauthorized(detail?: string): NextResponse {
  return NextResponse.json(
    { error: "Authentication required", ...(detail ? { detail } : {}) },
    { status: 401 },
  );
}

/** 403 — Authenticated but insufficient permissions */
export function forbidden(detail?: string): NextResponse {
  return NextResponse.json(
    { error: "Insufficient permissions", ...(detail ? { detail } : {}) },
    { status: 403 },
  );
}

// =============================================================================
// SESSION HELPER
// =============================================================================

async function getSession(): Promise<{ userId: string; role: UserRole } | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  return {
    userId: session.user.id,
    role: (session.user.role || "visitor") as UserRole,
  };
}

// =============================================================================
// GUARDS
// =============================================================================

/**
 * Require an authenticated user with museum_admin or super_admin role.
 * Returns AuthedAdmin on success, or a 401/403 NextResponse on failure.
 *
 * Use for: /api/admin/dashboard, /api/admin/mutations, etc.
 */
export async function requireAdmin(): Promise<AuthedAdmin | NextResponse> {
  const session = await getSession();
  if (!session) return unauthorized();
  if (!can(session.role, "museum:manage")) {
    return forbidden(`Role "${session.role}" cannot manage museums. Required: museum_admin+`);
  }
  return {
    userId: session.userId,
    role: session.role,
    isSuperAdmin: session.role === "super_admin",
  };
}

/**
 * Require an authenticated user with curator, museum_admin, or super_admin role.
 * Returns AuthedUser on success, or a 401/403 NextResponse on failure.
 *
 * Use for: /api/admin/jobs, /api/admin/onboarding, /api/moderation/*
 */
export async function requireCurator(): Promise<AuthedUser | NextResponse> {
  const session = await getSession();
  if (!session) return unauthorized();
  if (!isRoleAtLeast(session.role, "curator")) {
    return forbidden(`Role "${session.role}" is below curator.`);
  }
  return {
    userId: session.userId,
    role: session.role,
    isSuperAdmin: session.role === "super_admin",
  };
}

/**
 * Require super_admin role or valid CRON_SECRET.
 * Returns CronAuth on success, or a 401 NextResponse on failure.
 *
 * Checks in order:
 *   1. x-vercel-cron header (set automatically by Vercel)
 *   2. Authorization: Bearer <CRON_SECRET>
 *   3. Authenticated session with super_admin role
 *
 * IMPORTANT: If CRON_SECRET is not configured, API key auth is disabled
 * entirely (does NOT fall through). Only Vercel cron or super_admin session.
 *
 * Use for: /api/cron/*
 */
export async function requireCron(request: NextRequest): Promise<CronAuth | NextResponse> {
  // 1. Vercel cron header (trusted — set by platform)
  if (request.headers.get("x-vercel-cron")) {
    return { method: "vercel_cron" };
  }

  // 2. CRON_SECRET bearer token
  const cronSecret = env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader === `Bearer ${cronSecret}`) {
      return { method: "cron_secret" };
    }
  }

  // 3. super_admin session
  const session = await getSession();
  if (session && session.role === "super_admin") {
    return { method: "super_admin" };
  }

  // Nothing matched
  return unauthorized("Provide CRON_SECRET, x-vercel-cron header, or super_admin session.");
}

/**
 * Require a specific permission.
 * Returns AuthedUser on success, or a 401/403 NextResponse on failure.
 */
export async function requirePermission(permission: Permission): Promise<AuthedUser | NextResponse> {
  const session = await getSession();
  if (!session) return unauthorized();
  if (!can(session.role, permission)) {
    return forbidden(`Missing permission: ${permission}. Role: ${session.role}`);
  }
  return {
    userId: session.userId,
    role: session.role,
    isSuperAdmin: session.role === "super_admin",
  };
}

/**
 * Type guard: check if a guard result is an error response.
 */
export function isGuardError(result: unknown): result is NextResponse {
  return result instanceof NextResponse;
}
