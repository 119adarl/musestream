/**
 * Two-Factor Authentication API
 *
 * POST /api/auth/two-factor { action: "setup" }    → Generate TOTP secret + QR
 * POST /api/auth/two-factor { action: "confirm", code }  → Confirm 2FA setup
 * POST /api/auth/two-factor { action: "verify", code }   → Verify during login
 * POST /api/auth/two-factor { action: "disable", code }  → Disable 2FA
 * POST /api/auth/two-factor { action: "backup" }  → Regenerate backup codes
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  setupTwoFactor,
  confirmTwoFactor,
  verifyTwoFactorCode,
  disableTwoFactor,
  regenerateBackupCodes,
} from "@/lib/auth/two-factor";
import { verifyPassword } from "@/lib/auth/password";
import {
  checkRateLimit,
  commitRateLimitTicket,
  isRateLimited,
  RATE_LIMIT_AUTH,
} from "@/lib/rate-limit";

/** 10 attempts per 15 minutes per client, counted separately for this endpoint. */
const AUTH_RATE_LIMIT = { ...RATE_LIMIT_AUTH, prefix: "auth:two-factor" };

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

    const { action, code, password } = await request.json();
    const userId = session.user.id;
    const userEmail = session.user.email || "";

    switch (action) {
      // ── Setup: Generate secret and QR code ─────────────────────────────
      case "setup": {
        const setupResult = await setupTwoFactor(userId, userEmail);
        return NextResponse.json({
          success: true,
          secret: setupResult.secret,
          otpauthUrl: setupResult.otpauthUrl,
          backupCodes: setupResult.backupCodes,
          message: "Scan the QR code with your authenticator app, then confirm with a code.",
        });
      }

      // ── Confirm: Verify first TOTP code to activate 2FA ───────────────
      case "confirm": {
        if (!code) {
          return NextResponse.json({ error: "Code is required" }, { status: 400 });
        }
        const confirmed = await confirmTwoFactor(userId, code);
        if (!confirmed) {
          return NextResponse.json(
            { error: "Invalid code. Make sure your authenticator app time is synced." },
            { status: 400 }
          );
        }

        await prisma.authAuditLog.create({
          data: { userId, action: "2fa_enable", status: "success" },
        });

        return NextResponse.json({
          success: true,
          message: "Two-factor authentication enabled successfully.",
        });
      }

      // ── Verify: Check TOTP code during login ──────────────────────────
      case "verify": {
        if (!code) {
          return NextResponse.json({ error: "Code is required" }, { status: 400 });
        }
        const verification = await verifyTwoFactorCode(userId, code);
        if (!verification.valid) {
          await prisma.authAuditLog.create({
            data: { userId, action: "2fa_verify", status: "failure" },
          });
          return NextResponse.json(
            { error: "Invalid code. Try again or use a backup code." },
            { status: 400 }
          );
        }

        await prisma.authAuditLog.create({
          data: {
            userId,
            action: "2fa_verify",
            status: "success",
            metadata: { method: verification.method },
          },
        });

        return NextResponse.json({
          success: true,
          method: verification.method,
          message: "Two-factor verification successful.",
        });
      }

      // ── Disable: Turn off 2FA (requires password) ─────────────────────
      case "disable": {
        if (!password) {
          return NextResponse.json(
            { error: "Password is required to disable 2FA" },
            { status: 400 }
          );
        }

        // Verify password first
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { passwordHash: true },
        });

        if (!user?.passwordHash) {
          return NextResponse.json(
            { error: "Cannot disable 2FA for social-only accounts" },
            { status: 400 }
          );
        }

        const passwordValid = await verifyPassword(password, user.passwordHash);
        if (!passwordValid) {
          return NextResponse.json({ error: "Invalid password" }, { status: 400 });
        }

        await disableTwoFactor(userId);

        await prisma.authAuditLog.create({
          data: { userId, action: "2fa_disable", status: "success" },
        });

        return NextResponse.json({
          success: true,
          message: "Two-factor authentication disabled.",
        });
      }

      // ── Backup: Regenerate backup codes ────────────────────────────────
      case "backup": {
        if (!code) {
          return NextResponse.json(
            { error: "Current 2FA code required to regenerate backup codes" },
            { status: 400 }
          );
        }

        const valid = await verifyTwoFactorCode(userId, code);
        if (!valid.valid) {
          return NextResponse.json({ error: "Invalid 2FA code" }, { status: 400 });
        }

        const newCodes = await regenerateBackupCodes(userId);

        return NextResponse.json({
          success: true,
          backupCodes: newCodes,
          message: "New backup codes generated. Save them securely.",
        });
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error("[Auth] 2FA error:", error);
    return NextResponse.json(
      { error: "Two-factor authentication error" },
      { status: 500 }
    );
  }
}
