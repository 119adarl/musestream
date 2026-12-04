/**
 * Password Reset Flow
 *
 * POST /api/auth/reset-password
 *   Body: { email } → Sends reset email with token
 *
 * PUT /api/auth/reset-password
 *   Body: { token, newPassword } → Resets password using token
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, validatePasswordStrength } from "@/lib/auth/password";
import {
  createPasswordResetToken,
  verifyPasswordResetToken,
  consumePasswordResetToken,
  revokeAllRefreshTokens,
} from "@/lib/auth/tokens";
import { sendPasswordResetEmail } from "@/lib/email/send";
import type { EmailLocale } from "@/lib/email/templates";
import {
  checkRateLimit,
  commitRateLimitTicket,
  isRateLimited,
  RATE_LIMIT_AUTH,
} from "@/lib/rate-limit";

/** 10 attempts per 15 minutes per client, counted separately for this endpoint. */
const AUTH_RATE_LIMIT = { ...RATE_LIMIT_AUTH, prefix: "auth:reset-password" };

// =============================================================================
// POST — Request password reset (send email)
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Brute-force protection: every attempt counts, successful or not.
  const rl = checkRateLimit(request, AUTH_RATE_LIMIT);
  if (isRateLimited(rl)) return rl;
  commitRateLimitTicket(rl);

  try {
    const { email, locale } = await request.json();

    if (!email) {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Always return success to prevent email enumeration
    const genericResponse = NextResponse.json({
      success: true,
      message: "If an account exists with that email, a reset link has been sent.",
    });

    // Find user
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, passwordHash: true },
    });

    // No user or social-only account (no password) — return generic response
    if (!user || !user.passwordHash) {
      return genericResponse;
    }

    // Create reset token and send email
    const token = await createPasswordResetToken(user.id);
    const ipAddress = request.headers.get("x-forwarded-for")
      || request.headers.get("x-real-ip")
      || undefined;

    // Send password reset email (non-blocking — always return generic response)
    await sendPasswordResetEmail({
      userId: user.id,
      email: normalizedEmail,
      name: undefined, // Don't leak name in reset flow
      token,
      locale: (locale as EmailLocale) || "en",
      ipAddress,
    }).catch((err) => {
      console.error("[Auth] Failed to send password reset email:", err);
    });

    // Audit log
    await prisma.authAuditLog.create({
      data: {
        userId: user.id,
        action: "password_reset_requested",
        status: "success",
        ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip"),
      },
    });

    return genericResponse;
  } catch (error) {
    console.error("[Auth] Password reset request error:", error);
    return NextResponse.json(
      { error: "Failed to process request" },
      { status: 500 }
    );
  }
}

// =============================================================================
// PUT — Execute password reset
// =============================================================================

export async function PUT(request: NextRequest): Promise<NextResponse> {
  // Brute-force protection: every attempt counts, successful or not.
  const rl = checkRateLimit(request, AUTH_RATE_LIMIT);
  if (isRateLimited(rl)) return rl;
  commitRateLimitTicket(rl);

  try {
    const { token, newPassword } = await request.json();

    if (!token || !newPassword) {
      return NextResponse.json(
        { error: "Token and new password are required" },
        { status: 400 }
      );
    }

    // Validate password strength
    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      return NextResponse.json(
        { error: strength.feedback[0] || "Password too weak", feedback: strength.feedback },
        { status: 400 }
      );
    }

    // Verify token
    const tokenResult = await verifyPasswordResetToken(token);
    if (!tokenResult) {
      return NextResponse.json(
        { error: "Invalid or expired reset link. Please request a new one." },
        { status: 400 }
      );
    }

    // Hash new password
    const passwordHash = await hashPassword(newPassword);

    // Update password and invalidate all sessions
    await prisma.$transaction([
      prisma.user.update({
        where: { id: tokenResult.userId },
        data: { passwordHash },
      }),
      // Invalidate all existing sessions
      prisma.authSession.deleteMany({
        where: { userId: tokenResult.userId },
      }),
    ]);

    // Revoke all refresh tokens
    await revokeAllRefreshTokens(tokenResult.userId);

    // Consume the reset token
    await consumePasswordResetToken(tokenResult.tokenId);

    // Audit log
    await prisma.authAuditLog.create({
      data: {
        userId: tokenResult.userId,
        action: "password_change",
        status: "success",
        ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip"),
        metadata: { method: "reset_token" },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Password has been reset. Please sign in with your new password.",
    });
  } catch (error) {
    console.error("[Auth] Password reset execution error:", error);
    return NextResponse.json(
      { error: "Failed to reset password" },
      { status: 500 }
    );
  }
}
