/**
 * POST /api/auth/refresh
 *
 * Rotate JWT refresh tokens.
 *
 * Body: { refreshToken: string }
 * Returns: { accessToken, refreshToken, expiresIn }
 *
 * Implements Refresh Token Rotation (RTR):
 *   - Old token is immediately revoked
 *   - New token is issued
 *   - Reuse of a revoked token invalidates ALL user tokens (theft detection)
 */

import { NextRequest, NextResponse } from "next/server";
import { rotateRefreshToken } from "@/lib/auth/tokens";
import {
  checkRateLimit,
  commitRateLimitTicket,
  isRateLimited,
  RATE_LIMIT_AUTH,
} from "@/lib/rate-limit";

/** 10 attempts per 15 minutes per client, counted separately for this endpoint. */
const AUTH_RATE_LIMIT = { ...RATE_LIMIT_AUTH, prefix: "auth:refresh" };

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Brute-force protection: every attempt counts, successful or not.
  const rl = checkRateLimit(request, AUTH_RATE_LIMIT);
  if (isRateLimited(rl)) return rl;
  commitRateLimitTicket(rl);

  try {
    const { refreshToken } = await request.json();

    if (!refreshToken) {
      return NextResponse.json(
        { error: "Refresh token is required" },
        { status: 400 }
      );
    }

    const result = await rotateRefreshToken(refreshToken, {
      userAgent: request.headers.get("user-agent") || undefined,
      ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || undefined,
    });

    if (!result) {
      return NextResponse.json(
        { error: "Invalid or expired refresh token. Please sign in again." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      refreshToken: result.newToken,
      userId: result.userId,
    });
  } catch (error) {
    console.error("[Auth] Refresh token error:", error);
    return NextResponse.json(
      { error: "Token refresh failed" },
      { status: 500 }
    );
  }
}
