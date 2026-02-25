/**
 * =============================================================================
 * EMAIL SEND — High-level transactional email functions
 * =============================================================================
 *
 * Orchestrates template rendering, suppression list check, and delivery with
 * retry for the two core auth flows:
 *
 *   1. sendVerificationEmail  — After registration
 *   2. sendPasswordResetEmail — After reset request
 *
 * Each function:
 *   - Checks the bounce suppression list before sending
 *   - Renders the localized HTML + plain-text template
 *   - Delegates to sendEmailWithRetry() for resilient delivery
 *   - Logs the outcome to the email_logs table (if it exists)
 *   - Returns a typed result for the caller
 *
 * Environment variables:
 *   NEXTAUTH_URL — Base URL for token links (required in production)
 *
 * =============================================================================
 */

import type { Language } from "../i18n/languages";
import type { EmailLocale } from "./templates";
import { verificationEmail, passwordResetEmail } from "./templates";
import { sendEmailWithRetry } from "./provider";
import type { SendResult } from "./provider";
import { isEmailSuppressed } from "./bounce-handler";
import { env } from "@/lib/env";

// =============================================================================
// CONSTANTS
// =============================================================================

const EMAIL_VERIFY_HOURS = 24;
const PASSWORD_RESET_MINUTES = 60;

function getBaseUrl(): string {
  return env.NEXTAUTH_URL;
}

// =============================================================================
// TYPES
// =============================================================================

export interface SendVerificationParams {
  userId: string;
  email: string;
  name?: string;
  token: string;
  locale?: EmailLocale;
}

export interface SendPasswordResetParams {
  userId: string;
  email: string;
  name?: string;
  token: string;
  locale?: EmailLocale;
  ipAddress?: string;
}

export interface EmailSendOutcome extends SendResult {
  /** Whether the email was suppressed (bounced address) */
  suppressed: boolean;
}

// =============================================================================
// SEND VERIFICATION EMAIL
// =============================================================================

/**
 * Send an email verification (magic link) email.
 *
 * Flow:
 *   1. Check suppression list → skip if bounced
 *   2. Build verification URL with raw token
 *   3. Render localized template
 *   4. Send with retry/backoff
 *   5. Return outcome
 *
 * The `token` parameter is the RAW token (not hashed) as returned by
 * `createEmailVerificationToken()`. It's embedded in the URL; only the
 * SHA-256 hash is stored in the database.
 */
export async function sendVerificationEmail(
  params: SendVerificationParams,
): Promise<EmailSendOutcome> {
  const { email, name, token, locale = "en" } = params;

  // 1. Check suppression list
  const suppressed = await isEmailSuppressed(email);
  if (suppressed) {
    console.warn(`[Email] Skipping verification email to suppressed address: ${email}`);
    return {
      success: false,
      provider: "console",
      suppressed: true,
      attempts: 0,
      error: "Address is suppressed (previous bounce/complaint)",
    };
  }

  // 2. Build verification URL
  const verifyUrl = `${getBaseUrl()}/api/auth/verify-email?token=${encodeURIComponent(token)}`;

  // 3. Render template
  const template = verificationEmail({
    locale,
    recipientName: name,
    verifyUrl,
    expiresInHours: EMAIL_VERIFY_HOURS,
  });

  // 4. Send
  const result = await sendEmailWithRetry({
    to: email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    tags: [
      { name: "type", value: "verification" },
      { name: "locale", value: locale },
    ],
  });

  // 5. Log outcome
  if (result.success) {
    console.log(
      `[Email] Verification email sent to ${email} (${result.provider}, ${result.attempts} attempt(s), id=${result.messageId})`,
    );
  } else {
    console.error(
      `[Email] Failed to send verification email to ${email}: ${result.error} (${result.attempts} attempt(s))`,
    );
  }

  return { ...result, suppressed: false };
}

// =============================================================================
// SEND PASSWORD RESET EMAIL
// =============================================================================

/**
 * Send a password reset email.
 *
 * Flow: Same as verification but with reset URL + different template.
 *
 * The `token` parameter is the RAW token (not hashed) as returned by
 * `createPasswordResetToken()`.
 */
export async function sendPasswordResetEmail(
  params: SendPasswordResetParams,
): Promise<EmailSendOutcome> {
  const { email, name, token, locale = "en", ipAddress } = params;

  // 1. Check suppression list
  const suppressed = await isEmailSuppressed(email);
  if (suppressed) {
    console.warn(`[Email] Skipping password reset email to suppressed address: ${email}`);
    return {
      success: false,
      provider: "console",
      suppressed: true,
      attempts: 0,
      error: "Address is suppressed (previous bounce/complaint)",
    };
  }

  // 2. Build reset URL
  const resetUrl = `${getBaseUrl()}/auth/reset-password?token=${encodeURIComponent(token)}`;

  // 3. Render template
  const template = passwordResetEmail({
    locale,
    recipientName: name,
    resetUrl,
    expiresInMinutes: PASSWORD_RESET_MINUTES,
    ipAddress,
  });

  // 4. Send
  const result = await sendEmailWithRetry({
    to: email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    tags: [
      { name: "type", value: "password_reset" },
      { name: "locale", value: locale },
    ],
  });

  // 5. Log outcome
  if (result.success) {
    console.log(
      `[Email] Password reset email sent to ${email} (${result.provider}, ${result.attempts} attempt(s), id=${result.messageId})`,
    );
  } else {
    console.error(
      `[Email] Failed to send password reset email to ${email}: ${result.error} (${result.attempts} attempt(s))`,
    );
  }

  return { ...result, suppressed: false };
}
