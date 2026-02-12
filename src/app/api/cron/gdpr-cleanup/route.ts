/**
 * POST /api/cron/gdpr-cleanup
 *
 * Daily cron job to:
 *   1. Execute account deletions past their grace period
 *   2. Clean up expired auth tokens
 *
 * Authorization: CRON_SECRET or super_admin role (enforced by middleware)
 */

import { NextRequest, NextResponse } from "next/server";
import { processPendingDeletions } from "@/lib/auth/gdpr";
import { cleanupExpiredTokens } from "@/lib/auth/tokens";

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Auth is handled by middleware (CRON_SECRET or super_admin)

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
