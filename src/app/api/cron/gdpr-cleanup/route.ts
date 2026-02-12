/**
 * POST /api/cron/gdpr-cleanup
 *
 * Daily cron job to:
 *   1. Execute account deletions past their grace period
 *   2. Clean up expired auth tokens
 *
 * Auth: CRON_SECRET, x-vercel-cron, or super_admin session.
 *       Defense-in-depth — also enforced by middleware.
 */

import { NextRequest, NextResponse } from "next/server";
import { processPendingDeletions } from "@/lib/auth/gdpr";
import { cleanupExpiredTokens } from "@/lib/auth/tokens";
import { requireCron, isGuardError } from "@/lib/auth/route-guards";

export async function POST(request: NextRequest): Promise<NextResponse> {
  // ── Defense-in-depth: require cron auth regardless of middleware ──
  const guard = await requireCron(request);
  if (isGuardError(guard)) return guard;

  try {
    const [deletionResult, tokenCleanup] = await Promise.all([
      processPendingDeletions(),
      cleanupExpiredTokens(),
    ]);

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      deletions: {
        processed: deletionResult.processed,
        failed: deletionResult.failed,
        errors: deletionResult.errors.length > 0 ? deletionResult.errors : undefined,
      },
      tokenCleanup: {
        emailTokensRemoved: tokenCleanup.emailTokens,
        resetTokensRemoved: tokenCleanup.resetTokens,
        refreshTokensRemoved: tokenCleanup.refreshTokens,
      },
    });
  } catch (error) {
    console.error("[GDPR Cron] Error:", error);
    return NextResponse.json(
      { error: "GDPR cleanup failed", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 }
    );
  }
}
