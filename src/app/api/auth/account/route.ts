/**
 * Account Management API
 *
 * DELETE /api/auth/account         → Request GDPR account deletion
 * GET    /api/auth/account/export  → Export personal data (GDPR Art. 20)
 * POST   /api/auth/account         → Migrate anonymous data to authenticated account
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { requestAccountDeletion, cancelAccountDeletion, exportUserData } from "@/lib/auth/gdpr";
import { migrateAnonymousData } from "@/lib/auth/migration";
import {
  checkRateLimit,
  commitRateLimitTicket,
  isRateLimited,
  RATE_LIMIT_AUTH,
} from "@/lib/rate-limit";

/** 10 attempts per 15 minutes per client, counted separately for this endpoint. */
const AUTH_RATE_LIMIT = { ...RATE_LIMIT_AUTH, prefix: "auth:account" };

// =============================================================================
// DELETE — Request account deletion (GDPR Art. 17)
// =============================================================================

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  // Brute-force protection: every attempt counts, successful or not.
  const rl = checkRateLimit(request, AUTH_RATE_LIMIT);
  if (isRateLimited(rl)) return rl;
  commitRateLimitTicket(rl);

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const result = await requestAccountDeletion(session.user.id);

    return NextResponse.json({
      success: true,
      scheduledAt: result.scheduledAt.toISOString(),
      gracePeriodDays: result.gracePeriodDays,
      message: result.message,
      cancelInstructions: "Log in before the scheduled date to cancel deletion.",
    });
  } catch (error) {
    console.error("[Auth] Account deletion request error:", error);
    return NextResponse.json(
      { error: "Failed to request account deletion" },
      { status: 500 }
    );
  }
}

// =============================================================================
// GET — Export personal data (GDPR Art. 20)
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");

    if (action === "cancel-deletion") {
      const cancelled = await cancelAccountDeletion(session.user.id);
      return NextResponse.json({
        success: true,
        cancelled,
        message: cancelled
          ? "Account deletion has been cancelled."
          : "No pending deletion found.",
      });
    }

    // Default: export data
    const data = await exportUserData(session.user.id);

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("[Auth] Account export error:", error);
    return NextResponse.json(
      { error: "Failed to export account data" },
      { status: 500 }
    );
  }
}

// =============================================================================
// POST — Migrate anonymous data to authenticated account
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Brute-force protection: every attempt counts, successful or not.
  const rl = checkRateLimit(request, AUTH_RATE_LIMIT);
  if (isRateLimited(rl)) return rl;
  commitRateLimitTicket(rl);

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { anonymousId } = await request.json();

    if (!anonymousId) {
      return NextResponse.json(
        { error: "anonymousId is required" },
        { status: 400 }
      );
    }

    const result = await migrateAnonymousData(session.user.id, anonymousId);

    return NextResponse.json({
      success: true,
      migration: {
        sessionsMigrated: result.sessionsMigrated,
        behaviorsMigrated: result.behaviorsMigrated,
        preferencesMerged: result.preferencesMerged,
        alreadyMigrated: result.alreadyMigrated,
      },
    });
  } catch (error) {
    console.error("[Auth] Migration error:", error);
    return NextResponse.json(
      { error: "Failed to migrate data" },
      { status: 500 }
    );
  }
}
