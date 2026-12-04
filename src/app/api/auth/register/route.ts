/**
 * POST /api/auth/register
 *
 * Create a new account with email/password.
 * Sends a verification email with magic link.
 *
 * Body:
 *   - name: string
 *   - email: string
 *   - password: string
 *   - acceptedTerms: boolean (must be true)
 *   - anonymousId?: string (localStorage visitorId for migration)
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, validatePasswordStrength } from "@/lib/auth/password";
import { createEmailVerificationToken } from "@/lib/auth/tokens";
import { migrateAnonymousData } from "@/lib/auth/migration";
import { sendVerificationEmail } from "@/lib/email/send";
import { TOS_VERSION } from "@/lib/legal/terms-of-service";
import type { EmailLocale } from "@/lib/email/templates";
import {
  checkRateLimit,
  commitRateLimitTicket,
  isRateLimited,
  RATE_LIMIT_AUTH,
} from "@/lib/rate-limit";

/** 10 attempts per 15 minutes per client, counted separately for this endpoint. */
const AUTH_RATE_LIMIT = { ...RATE_LIMIT_AUTH, prefix: "auth:register" };

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Brute-force protection: every attempt counts, successful or not.
  const rl = checkRateLimit(request, AUTH_RATE_LIMIT);
  if (isRateLimited(rl)) return rl;
  commitRateLimitTicket(rl);

  try {
    const body = await request.json();
    const { name, email, password, acceptedTerms, anonymousId, locale } = body;

    if (!acceptedTerms) {
      return NextResponse.json(
        { error: "You must accept the Terms of Service to create an account" },
        { status: 400 }
      );
    }

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 }
      );
    }

    // Validate password strength
    const strength = validatePasswordStrength(password);
    if (!strength.valid) {
      return NextResponse.json(
        { error: strength.feedback[0] || "Password too weak", feedback: strength.feedback },
        { status: 400 }
      );
    }

    // Check if email already exists
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existing) {
      // Don't reveal whether account exists — use generic message
      return NextResponse.json(
        { error: "Unable to create account. If you already have an account, try signing in." },
        { status: 409 }
      );
    }

    // Hash password with Argon2id
    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        name: name?.trim() || null,
        email: normalizedEmail,
        passwordHash,
        role: "visitor",
        anonymousId: anonymousId || null,
        tosAcceptedVersion: TOS_VERSION,
        tosAcceptedAt: new Date(),
      },
    });

    // Create email verification token and send verification email
    const verificationToken = await createEmailVerificationToken(user.id, normalizedEmail);

    // Send verification email (non-blocking — don't fail registration if email fails)
    const emailResult = await sendVerificationEmail({
      userId: user.id,
      email: normalizedEmail,
      name: name?.trim() || undefined,
      token: verificationToken,
      locale: (locale as EmailLocale) || "en",
    }).catch((err) => {
      console.error("[Auth] Failed to send verification email:", err);
      return null;
    });

    // Migrate anonymous data if provided
    if (anonymousId) {
      await migrateAnonymousData(user.id, anonymousId);
    }

    // Audit log
    await prisma.authAuditLog.create({
      data: {
        userId: user.id,
        action: "register",
        status: "success",
        ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip"),
        userAgent: request.headers.get("user-agent"),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Account created. Please check your email to verify your address.",
      userId: user.id,
      requiresVerification: true,
      emailSent: emailResult?.success ?? false,
    });
  } catch (error) {
    console.error("[Auth] Registration error:", error);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 }
    );
  }
}
