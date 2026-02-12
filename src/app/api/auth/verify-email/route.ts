/**
 * GET /api/auth/verify-email?token=...
 *
 * Verify a user's email address via magic link.
 * Redirects to success or error page.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyEmailToken } from "@/lib/auth/tokens";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.redirect(
      new URL("/auth/verify?error=missing_token", request.url)
    );
  }

  try {
    const result = await verifyEmailToken(token);

    if (!result) {
      return NextResponse.redirect(
        new URL("/auth/verify?error=invalid_or_expired", request.url)
      );
    }

    // Success — redirect to login with success message
    return NextResponse.redirect(
      new URL(`/auth/login?verified=true&email=${encodeURIComponent(result.email)}`, request.url)
    );
  } catch (error) {
    console.error("[Auth] Email verification error:", error);
    return NextResponse.redirect(
      new URL("/auth/verify?error=server_error", request.url)
    );
  }
}
