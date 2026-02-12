/**
 * =============================================================================
 * SECURE TOKEN GENERATION — Email verification & password reset
 * =============================================================================
 *
 * Generates cryptographically secure tokens for:
 *   - Email verification (magic links)
 *   - Password reset flows
 *   - Account linking confirmations
 *
 * Security properties:
 *   - 256-bit entropy from CSPRNG (crypto.randomBytes)
 *   - SHA-256 hashed before database storage (only hash is stored)
 *   - Original token sent via email (never stored in plaintext)
 *   - Time-limited expiration (configurable per use case)
 *   - Single-use (marked as used after first verification)
 *
 * This prevents database breaches from compromising pending tokens.
 */

import { createHash, randomBytes } from "crypto";
import { prisma } from "../db";

// =============================================================================
// TOKEN GENERATION
// =============================================================================

/**
 * Generate a cryptographically secure random token.
 *
 * Returns both the raw token (to send via email) and the hash (to store).
 * NEVER store the raw token in the database.
 */
export function generateSecureToken(lengthBytes: number = 32): {
  token: string;     // Raw token (URL-safe base64) — send to user
  tokenHash: string; // SHA-256 hash — store in database
} {
  const rawBytes = randomBytes(lengthBytes);
  const token = rawBytes.toString("base64url"); // URL-safe, no padding
  const tokenHash = createHash("sha256").update(token).digest("hex");

  return { token, tokenHash };
}

/**
 * Hash a token for database lookup.
 * Used when verifying a token received from the user.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// =============================================================================
// EMAIL VERIFICATION TOKENS
// =============================================================================

/** Email verification token validity: 24 hours */
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Create an email verification token for a user.
 *
 * Invalidates any existing unused tokens for the same email.
 * Returns the raw token to include in the magic link URL.
 */
export async function createEmailVerificationToken(
  userId: string,
  email: string
): Promise<string> {
  const { token, tokenHash } = generateSecureToken();
  const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);

  // Invalidate existing tokens for this user's email
  await prisma.emailVerificationToken.updateMany({
    where: { userId, email, usedAt: null },
    data: { usedAt: new Date() }, // Mark as consumed
  });

  // Create new token (store only the hash)
  await prisma.emailVerificationToken.create({
    data: {
      userId,
      token: tokenHash,
      email,
      expiresAt,
    },
  });

  return token;
}

/**
 * Verify an email verification token.
 *
 * Returns the user ID and email if valid, null otherwise.
 * Marks the token as used on success.
 */
export async function verifyEmailToken(rawToken: string): Promise<{
  userId: string;
  email: string;
} | null> {
  const tokenHash = hashToken(rawToken);

  const record = await prisma.emailVerificationToken.findUnique({
    where: { token: tokenHash },
  });

  if (!record) return null;
  if (record.usedAt) return null; // Already used
  if (record.expiresAt < new Date()) return null; // Expired

  // Mark as used
  await prisma.emailVerificationToken.update({
    where: { id: record.id },
    data: { usedAt: new Date() },
  });

  // Mark user's email as verified
  await prisma.user.update({
    where: { id: record.userId },
    data: { emailVerified: new Date() },
  });

  return { userId: record.userId, email: record.email };
}

// =============================================================================
// PASSWORD RESET TOKENS
// =============================================================================

/** Password reset token validity: 1 hour */
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

/**
 * Create a password reset token.
 *
 * Invalidates any existing unused reset tokens for the user.
 * Returns the raw token to include in the reset URL.
 */
export async function createPasswordResetToken(userId: string): Promise<string> {
  const { token, tokenHash } = generateSecureToken();
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

  // Invalidate existing tokens
  await prisma.passwordResetToken.updateMany({
    where: { userId, usedAt: null },
    data: { usedAt: new Date() },
  });

  await prisma.passwordResetToken.create({
    data: {
      userId,
      token: tokenHash,
      expiresAt,
    },
  });

  return token;
}

/**
 * Verify a password reset token.
 *
 * Returns the user ID if valid, null otherwise.
 * Does NOT mark as used — that happens after the password is actually changed.
 */
export async function verifyPasswordResetToken(rawToken: string): Promise<{
  userId: string;
  tokenId: string;
} | null> {
  const tokenHash = hashToken(rawToken);

  const record = await prisma.passwordResetToken.findUnique({
    where: { token: tokenHash },
  });

  if (!record) return null;
  if (record.usedAt) return null;
  if (record.expiresAt < new Date()) return null;

  return { userId: record.userId, tokenId: record.id };
}

/**
 * Consume a password reset token (mark as used after password change).
 */
export async function consumePasswordResetToken(tokenId: string): Promise<void> {
  await prisma.passwordResetToken.update({
    where: { id: tokenId },
    data: { usedAt: new Date() },
  });
}

// =============================================================================
// REFRESH TOKENS (JWT rotation)
// =============================================================================

/** Refresh token validity: 30 days */
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Create a refresh token for JWT rotation.
 */
export async function createRefreshToken(
  userId: string,
  metadata?: { userAgent?: string; ipAddress?: string }
): Promise<string> {
  const { token, tokenHash } = generateSecureToken(48); // 384-bit entropy
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  await prisma.refreshToken.create({
    data: {
      token: tokenHash,
      userId,
      expiresAt,
      userAgent: metadata?.userAgent,
      ipAddress: metadata?.ipAddress,
    },
  });

  return token;
}

/**
 * Rotate a refresh token — invalidate the old one and issue a new one.
 *
 * This implements refresh token rotation (RTR) to detect token theft:
 * if a stolen token is used after the legitimate client has already rotated,
 * both tokens are invalidated (the old one is already revoked).
 */
export async function rotateRefreshToken(
  oldRawToken: string,
  metadata?: { userAgent?: string; ipAddress?: string }
): Promise<{ newToken: string; userId: string } | null> {
  const oldHash = hashToken(oldRawToken);

  const existing = await prisma.refreshToken.findUnique({
    where: { token: oldHash },
  });

  if (!existing) return null;
  if (existing.revokedAt) {
    // Token reuse detected — possible theft. Revoke ALL tokens for this user.
    console.warn(`[Auth] Refresh token reuse detected for user ${existing.userId} — revoking all tokens`);
    await prisma.refreshToken.updateMany({
      where: { userId: existing.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return null;
  }
  if (existing.expiresAt < new Date()) return null;

  // Generate new token
  const { token: newToken, tokenHash: newHash } = generateSecureToken(48);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  // Atomically revoke old and create new
  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), replacedBy: newHash },
    }),
    prisma.refreshToken.create({
      data: {
        token: newHash,
        userId: existing.userId,
        expiresAt,
        userAgent: metadata?.userAgent,
        ipAddress: metadata?.ipAddress,
      },
    }),
  ]);

  return { newToken, userId: existing.userId };
}

/**
 * Revoke all refresh tokens for a user (e.g., on password change or logout-all).
 */
export async function revokeAllRefreshTokens(userId: string): Promise<number> {
  const result = await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

// =============================================================================
// CLEANUP
// =============================================================================

/**
 * Clean up expired tokens (run periodically via cron).
 */
export async function cleanupExpiredTokens(): Promise<{
  emailTokens: number;
  resetTokens: number;
  refreshTokens: number;
}> {
  const now = new Date();

  const [emailResult, resetResult, refreshResult] = await Promise.all([
    prisma.emailVerificationToken.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
    prisma.passwordResetToken.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
    prisma.refreshToken.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: now } },
          { revokedAt: { not: null }, createdAt: { lt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) } },
        ],
      },
    }),
  ]);

  return {
    emailTokens: emailResult.count,
    resetTokens: resetResult.count,
    refreshTokens: refreshResult.count,
  };
}
