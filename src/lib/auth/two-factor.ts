/**
 * =============================================================================
 * TWO-FACTOR AUTHENTICATION — TOTP via authenticator apps
 * =============================================================================
 *
 * Implements RFC 6238 TOTP (Time-based One-Time Passwords) for 2FA:
 *   - Compatible with Google Authenticator, Authy, 1Password, etc.
 *   - 6-digit codes, 30-second window, SHA-1 (standard)
 *   - 10 single-use backup codes for recovery
 *   - Secret encrypted at rest in the database
 *
 * Flow:
 *   1. User enables 2FA → generate secret + QR code
 *   2. User scans QR code in authenticator app
 *   3. User enters 6-digit code to confirm setup
 *   4. On login: after password, prompt for TOTP code
 *   5. Verify code (±1 window for clock skew tolerance)
 *
 * Dependencies: otpauth (RFC 6238 TOTP implementation)
 */

import { createHash, randomBytes, createCipheriv, createDecipheriv } from "crypto";
import { prisma } from "../db";

// =============================================================================
// CONFIGURATION
// =============================================================================

const ISSUER = "MuseStream";
const TOTP_DIGITS = 6;
const TOTP_PERIOD = 30; // seconds
const TOTP_WINDOW = 1;  // Allow ±1 period for clock skew
const BACKUP_CODE_COUNT = 10;

/**
 * Encryption key for TOTP secrets at rest.
 * MUST be set in production. 256-bit key, hex-encoded.
 */
import { env } from "@/lib/env";

const ENCRYPTION_KEY = env.TOTP_ENCRYPTION_KEY;

// =============================================================================
// SECRET ENCRYPTION (at rest)
// =============================================================================

function getEncryptionKey(): Buffer {
  if (!ENCRYPTION_KEY || ENCRYPTION_KEY.length < 32) {
    // In development, use a derived key from a fixed seed
    if (process.env.NODE_ENV === "development") {
      return createHash("sha256").update("dev-totp-key-not-for-production").digest();
    }
    throw new Error("TOTP_ENCRYPTION_KEY must be set in production (64-char hex string)");
  }
  return Buffer.from(ENCRYPTION_KEY, "hex");
}

function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(16);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");
  // Format: iv:authTag:ciphertext
  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

function decryptSecret(encrypted: string): string {
  const key = getEncryptionKey();
  const [ivHex, authTagHex, ciphertext] = encrypted.split(":");
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(ciphertext, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

// =============================================================================
// BACKUP CODES
// =============================================================================

/**
 * Generate backup codes (human-readable, 8 chars each).
 * Returns both plaintext (show to user) and hashed (store in DB).
 */
function generateBackupCodes(): {
  plaintext: string[];
  hashed: string[];
} {
  const plaintext: string[] = [];
  const hashed: string[] = [];

  for (let i = 0; i < BACKUP_CODE_COUNT; i++) {
    // 8-character alphanumeric code, grouped as XXXX-XXXX
    const code = randomBytes(4).toString("hex").toUpperCase();
    const formatted = `${code.slice(0, 4)}-${code.slice(4)}`;
    plaintext.push(formatted);
    hashed.push(createHash("sha256").update(formatted).digest("hex"));
  }

  return { plaintext, hashed };
}

// =============================================================================
// 2FA SETUP
// =============================================================================

export interface TwoFactorSetupResult {
  /** Base32-encoded secret (for manual entry) */
  secret: string;
  /** otpauth:// URI for QR code generation */
  otpauthUrl: string;
  /** Backup codes to show the user (one-time display) */
  backupCodes: string[];
}

/**
 * Begin 2FA setup: generate a TOTP secret and backup codes.
 *
 * The secret is stored encrypted in the database but NOT yet verified.
 * User must confirm by entering a valid TOTP code.
 */
export async function setupTwoFactor(
  userId: string,
  userEmail: string
): Promise<TwoFactorSetupResult> {
  const OTPAuth = await import("otpauth");

  // Generate a random secret
  const secretBytes = randomBytes(20); // 160 bits (standard for TOTP)
  const secret = new OTPAuth.Secret({ buffer: secretBytes.buffer.slice(secretBytes.byteOffset, secretBytes.byteOffset + secretBytes.byteLength) });

  const totp = new OTPAuth.TOTP({
    issuer: ISSUER,
    label: userEmail,
    algorithm: "SHA1",
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD,
    secret,
  });

  const otpauthUrl = totp.toString();
  const backupResult = generateBackupCodes();

  // Store encrypted secret and hashed backup codes (not yet verified)
  const encryptedSecret = encryptSecret(secret.base32);

  await prisma.twoFactorSecret.upsert({
    where: { userId },
    create: {
      userId,
      secret: encryptedSecret,
      backupCodes: backupResult.hashed,
      verifiedAt: null, // Not confirmed yet
    },
    update: {
      secret: encryptedSecret,
      backupCodes: backupResult.hashed,
      verifiedAt: null,
    },
  });

  return {
    secret: secret.base32,
    otpauthUrl,
    backupCodes: backupResult.plaintext,
  };
}

/**
 * Confirm 2FA setup by verifying a TOTP code from the authenticator app.
 */
export async function confirmTwoFactor(
  userId: string,
  code: string
): Promise<boolean> {
  const record = await prisma.twoFactorSecret.findUnique({
    where: { userId },
  });

  if (!record || record.verifiedAt) {
    return false; // No pending setup or already verified
  }

  const decryptedSecret = decryptSecret(record.secret);
  const isValid = await verifyTOTP(decryptedSecret, code);

  if (!isValid) return false;

  // Mark as verified and enable 2FA on the user
  await prisma.$transaction([
    prisma.twoFactorSecret.update({
      where: { userId },
      data: { verifiedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true },
    }),
  ]);

  return true;
}

// =============================================================================
// 2FA VERIFICATION (during login)
// =============================================================================

/**
 * Verify a TOTP code during login.
 *
 * Checks:
 * 1. Standard TOTP code (±1 window for clock skew)
 * 2. Backup code (single-use, removed after use)
 */
export async function verifyTwoFactorCode(
  userId: string,
  code: string
): Promise<{ valid: boolean; method: "totp" | "backup" | "none" }> {
  const record = await prisma.twoFactorSecret.findUnique({
    where: { userId },
  });

  if (!record || !record.verifiedAt) {
    return { valid: false, method: "none" };
  }

  // Try TOTP first
  const decryptedSecret = decryptSecret(record.secret);
  const totpValid = await verifyTOTP(decryptedSecret, code);

  if (totpValid) {
    return { valid: true, method: "totp" };
  }

  // Try backup code
  const normalizedCode = code.toUpperCase().replace(/\s/g, "");
  const codeHash = createHash("sha256").update(normalizedCode).digest("hex");

  const backupIndex = record.backupCodes.indexOf(codeHash);
  if (backupIndex !== -1) {
    // Remove the used backup code
    const updatedCodes = [...record.backupCodes];
    updatedCodes.splice(backupIndex, 1);

    await prisma.twoFactorSecret.update({
      where: { userId },
      data: { backupCodes: updatedCodes },
    });

    return { valid: true, method: "backup" };
  }

  return { valid: false, method: "none" };
}

// =============================================================================
// TOTP VERIFICATION HELPER
// =============================================================================

async function verifyTOTP(base32Secret: string, code: string): Promise<boolean> {
  try {
    const OTPAuth = await import("otpauth");
    const secret = OTPAuth.Secret.fromBase32(base32Secret);

    const totp = new OTPAuth.TOTP({
      issuer: ISSUER,
      algorithm: "SHA1",
      digits: TOTP_DIGITS,
      period: TOTP_PERIOD,
      secret,
    });

    // validate() returns the time step difference (null if invalid)
    const delta = totp.validate({ token: code, window: TOTP_WINDOW });
    return delta !== null;
  } catch {
    return false;
  }
}

// =============================================================================
// 2FA MANAGEMENT
// =============================================================================

/**
 * Disable 2FA for a user (requires password verification first).
 */
export async function disableTwoFactor(userId: string): Promise<void> {
  await prisma.$transaction([
    prisma.twoFactorSecret.deleteMany({ where: { userId } }),
    prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: false },
    }),
  ]);
}

/**
 * Regenerate backup codes (user must be authenticated + 2FA verified).
 */
export async function regenerateBackupCodes(userId: string): Promise<string[]> {
  const backupResult = generateBackupCodes();

  await prisma.twoFactorSecret.update({
    where: { userId },
    data: { backupCodes: backupResult.hashed },
  });

  return backupResult.plaintext;
}

/**
 * Check if a user has 2FA enabled.
 */
export async function isTwoFactorEnabled(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { twoFactorEnabled: true },
  });
  return user?.twoFactorEnabled ?? false;
}
