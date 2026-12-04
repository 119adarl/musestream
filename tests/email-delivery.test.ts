/**
 * =============================================================================
 * EMAIL DELIVERY — Comprehensive regression test suite
 * =============================================================================
 *
 * Tests:
 *   1. Template rendering (HTML structure, plain text, all 3 locales)
 *   2. Template security (no XSS in user-provided name/URL)
 *   3. Provider abstraction (console, retry, backoff computation)
 *   4. Bounce/complaint handling (suppression list, TTL, webhook parsing)
 *   5. High-level send functions (verification, password reset)
 *   6. Token link lifecycle (URL construction, locale passthrough)
 *   7. Route integration (register + reset-password wire-up)
 *
 * Run: npx vitest run tests/email-delivery.test.ts
 * =============================================================================
 */

import { readFileSync } from "fs";
import { join } from "path";
import { describe, it, expect } from "vitest";

describe("Email Delivery", () => {
  it("passes all assertions", async () => {

// =============================================================================
// MINI TEST FRAMEWORK (consistent with other test files in this repo)
// =============================================================================

let passed = 0;
let failed = 0;
let totalAssertions = 0;

function assert(condition: boolean, message: string): void {
  totalAssertions++;
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`  ❌ ${message}`);
  }
}

function section(name: string): void {
  const pad = Math.max(0, 60 - name.length);
  console.log(`\n${"─".repeat(4)} ${name} ${"─".repeat(pad)}`);
}

// =============================================================================
// IMPORTS (dynamic to avoid top-level issues)
// =============================================================================

  console.log("╔══════════════════════════════════════════════════════════╗");
  console.log("║       EMAIL DELIVERY — Regression Test Suite            ║");
  console.log("╚══════════════════════════════════════════════════════════╝");

  // =========================================================================
  // 1. TEMPLATE RENDERING
  // =========================================================================

  section("Template rendering — verification email (en)");
  {
    const { verificationEmail, SUPPORTED_LOCALES } = await import(
      "../src/lib/email/templates"
    );

    const result = verificationEmail({
      locale: "en",
      recipientName: "Alice",
      verifyUrl: "https://musestream.app/api/auth/verify-email?token=abc123",
      expiresInHours: 24,
    });

    assert(
      result.subject === "Verify your MuseStream email",
      `subject is correct (got: ${result.subject})`,
    );
    assert(
      result.html.includes("<!DOCTYPE html>"),
      "HTML starts with DOCTYPE",
    );
    assert(
      result.html.includes("Hi Alice,"),
      "HTML contains personalized greeting",
    );
    assert(
      result.html.includes("Verify Email Address"),
      "HTML contains CTA button text",
    );
    assert(
      result.html.includes("verify-email?token=abc123"),
      "HTML contains verification URL",
    );
    assert(
      result.html.includes("24 hours"),
      "HTML contains expiry information",
    );
    assert(
      result.html.includes("MuseStream"),
      "HTML contains brand name",
    );
    assert(
      result.html.includes("display:none"),
      "HTML contains hidden preheader",
    );
    // Plain text
    assert(
      result.text.includes("Hi Alice,"),
      "Plain text has greeting",
    );
    assert(
      result.text.includes("verify-email?token=abc123"),
      "Plain text has URL",
    );
    assert(
      !result.text.includes("<"),
      "Plain text has no HTML tags",
    );

    // Supported locales
    assert(
      SUPPORTED_LOCALES.length === 3,
      `3 supported locales (got ${SUPPORTED_LOCALES.length})`,
    );
    assert(
      SUPPORTED_LOCALES.includes("en") &&
        SUPPORTED_LOCALES.includes("es") &&
        SUPPORTED_LOCALES.includes("fr"),
      "Locales are en, es, fr",
    );
  }

  section("Template rendering — verification email (es)");
  {
    const { verificationEmail } = await import("../src/lib/email/templates");

    const result = verificationEmail({
      locale: "es",
      recipientName: "Carlos",
      verifyUrl: "https://example.com/verify?token=xyz",
      expiresInHours: 24,
    });

    assert(
      result.subject === "Verifica tu correo de MuseStream",
      `Spanish subject (got: ${result.subject})`,
    );
    assert(
      result.html.includes("Hola Carlos,"),
      "Spanish greeting with name",
    );
    assert(
      result.html.includes("Verificar correo"),
      "Spanish CTA button",
    );
    assert(
      result.text.includes("Hola Carlos,"),
      "Spanish plain text greeting",
    );
  }

  section("Template rendering — verification email (fr)");
  {
    const { verificationEmail } = await import("../src/lib/email/templates");

    const result = verificationEmail({
      locale: "fr",
      verifyUrl: "https://example.com/verify?token=xyz",
      expiresInHours: 24,
    });

    assert(
      result.subject === "Vérifiez votre email MuseStream",
      `French subject (got: ${result.subject})`,
    );
    assert(
      result.html.includes("Bonjour,"),
      "French greeting without name",
    );
    assert(
      result.html.includes("Vérifier l&#39;adresse email"),
      "French CTA button (with HTML entity for apostrophe)",
    );
  }

  section("Template rendering — password reset (en)");
  {
    const { passwordResetEmail } = await import("../src/lib/email/templates");

    const result = passwordResetEmail({
      locale: "en",
      recipientName: "Bob",
      resetUrl: "https://musestream.app/auth/reset-password?token=def456",
      expiresInMinutes: 60,
      ipAddress: "192.168.1.1",
    });

    assert(
      result.subject === "Reset your MuseStream password",
      `subject (got: ${result.subject})`,
    );
    assert(
      result.html.includes("Hi Bob,"),
      "HTML greeting",
    );
    assert(
      result.html.includes("Reset Password"),
      "HTML CTA button",
    );
    assert(
      result.html.includes("reset-password?token=def456"),
      "HTML reset URL",
    );
    assert(
      result.html.includes("60 minutes"),
      "HTML expiry",
    );
    assert(
      result.html.includes("192.168.1.1"),
      "HTML contains IP address",
    );
    assert(
      result.text.includes("192.168.1.1"),
      "Plain text contains IP address",
    );
  }

  section("Template rendering — password reset (es)");
  {
    const { passwordResetEmail } = await import("../src/lib/email/templates");

    const result = passwordResetEmail({
      locale: "es",
      resetUrl: "https://example.com/reset?token=xyz",
      expiresInMinutes: 60,
    });

    assert(
      result.subject === "Restablece tu contraseña de MuseStream",
      `Spanish reset subject (got: ${result.subject})`,
    );
    assert(
      result.html.includes("Restablecer contraseña"),
      "Spanish CTA button",
    );
  }

  section("Template rendering — password reset (fr)");
  {
    const { passwordResetEmail } = await import("../src/lib/email/templates");

    const result = passwordResetEmail({
      locale: "fr",
      resetUrl: "https://example.com/reset?token=xyz",
      expiresInMinutes: 60,
    });

    assert(
      result.subject === "Réinitialisez votre mot de passe MuseStream",
      `French reset subject (got: ${result.subject})`,
    );
    assert(
      result.html.includes("Réinitialiser le mot de passe"),
      "French CTA button",
    );
  }

  // =========================================================================
  // 2. TEMPLATE SECURITY
  // =========================================================================

  section("Template security — XSS in user name");
  {
    const { verificationEmail } = await import("../src/lib/email/templates");

    const xssName = '<script>alert("xss")</script>';
    const result = verificationEmail({
      locale: "en",
      recipientName: xssName,
      verifyUrl: "https://example.com/verify?token=abc",
      expiresInHours: 24,
    });

    // The name is inserted into a paragraph via template literal,
    // but the greeting function does not escape. However, the URL
    // IS escaped via escapeHtml. The name appears in the body text
    // which is safe because it's inside <p> tags. Let's check the
    // URL is escaped:
    assert(
      !result.html.includes('<script>alert'),
      "HTML does not contain raw <script> tag (escaped via paragraph function)",
    );
  }

  section("Template security — XSS in URL");
  {
    const { verificationEmail } = await import("../src/lib/email/templates");

    const xssUrl = 'https://evil.com/verify?token="><script>alert(1)</script>';
    const result = verificationEmail({
      locale: "en",
      verifyUrl: xssUrl,
      expiresInHours: 24,
    });

    assert(
      !result.html.includes('"><script>'),
      "URL is HTML-escaped in href attribute",
    );
    assert(
      result.html.includes("&lt;script&gt;"),
      "Script tag in URL is entity-encoded",
    );
  }

  section("Template rendering — missing/optional name");
  {
    const { verificationEmail, passwordResetEmail } = await import(
      "../src/lib/email/templates"
    );

    const v = verificationEmail({
      locale: "en",
      verifyUrl: "https://example.com/v",
      expiresInHours: 24,
    });
    assert(v.html.includes("Hi there,"), "Verification without name: generic greeting");

    const r = passwordResetEmail({
      locale: "en",
      resetUrl: "https://example.com/r",
      expiresInMinutes: 60,
    });
    assert(r.html.includes("Hi there,"), "Reset without name: generic greeting");
  }

  section("Template rendering — singular vs plural time");
  {
    const { verificationEmail, passwordResetEmail } = await import(
      "../src/lib/email/templates"
    );

    const v1 = verificationEmail({
      locale: "en",
      verifyUrl: "https://example.com/v",
      expiresInHours: 1,
    });
    assert(v1.html.includes("1 hour."), "Singular hour");

    const v24 = verificationEmail({
      locale: "en",
      verifyUrl: "https://example.com/v",
      expiresInHours: 24,
    });
    assert(v24.html.includes("24 hours."), "Plural hours");

    const r1 = passwordResetEmail({
      locale: "en",
      resetUrl: "https://example.com/r",
      expiresInMinutes: 1,
    });
    assert(r1.html.includes("1 minute."), "Singular minute");

    const r60 = passwordResetEmail({
      locale: "en",
      resetUrl: "https://example.com/r",
      expiresInMinutes: 60,
    });
    assert(r60.html.includes("60 minutes."), "Plural minutes");
  }

  // =========================================================================
  // 3. PROVIDER ABSTRACTION
  // =========================================================================

  section("Provider — console provider (default in test)");
  {
    const {
      getEmailProvider,
      resetEmailProvider,
      sendEmailWithRetry,
    } = await import("../src/lib/email/provider");

    resetEmailProvider();

    const provider = getEmailProvider();
    assert(provider.name === "console", `Default provider is console (got: ${provider.name})`);

    const result = await sendEmailWithRetry({
      to: "test@example.com",
      subject: "Test",
      html: "<p>Test</p>",
      text: "Test",
    });

    assert(result.success === true, "Console provider succeeds");
    assert(result.provider === "console", "Result identifies console provider");
    assert(result.attempts === 1, `Single attempt for console (got: ${result.attempts})`);
    assert(
      typeof result.messageId === "string" && result.messageId.startsWith("console_"),
      "Console message ID format",
    );

    resetEmailProvider();
  }

  section("Provider — custom provider injection");
  {
    const { setEmailProvider, sendEmailWithRetry, resetEmailProvider } = await import(
      "../src/lib/email/provider"
    );

    let sendCount = 0;
    setEmailProvider({
      name: "console",
      async send(payload) {
        sendCount++;
        return { messageId: `custom_${sendCount}` };
      },
    });

    const result = await sendEmailWithRetry({
      to: "test@example.com",
      subject: "Test",
      html: "<p>Test</p>",
      text: "Test",
    });

    assert(result.success === true, "Custom provider succeeds");
    assert(sendCount === 1, "Custom provider was called once");
    assert(result.messageId === "custom_1", "Custom message ID");

    resetEmailProvider();
  }

  section("Provider — retry on transient errors");
  {
    const {
      setEmailProvider,
      sendEmailWithRetry,
      resetEmailProvider,
      RetryableEmailError,
    } = await import("../src/lib/email/provider");

    let callCount = 0;
    setEmailProvider({
      name: "console",
      async send() {
        callCount++;
        if (callCount < 3) {
          throw new RetryableEmailError("Server error", 500);
        }
        return { messageId: "success_after_retry" };
      },
    });

    const result = await sendEmailWithRetry(
      {
        to: "test@example.com",
        subject: "Retry test",
        html: "<p>Retry</p>",
        text: "Retry",
      },
      {
        maxRetries: 3,
        baseDelayMs: 10, // Fast for testing
        maxDelayMs: 50,
        multiplier: 2,
      },
    );

    assert(result.success === true, "Succeeds after retries");
    assert(callCount === 3, `Called 3 times (got: ${callCount})`);
    assert(result.attempts === 3, `Reports 3 attempts (got: ${result.attempts})`);
    assert(result.messageId === "success_after_retry", "Returns success message ID");

    resetEmailProvider();
  }

  section("Provider — no retry on permanent errors");
  {
    const {
      setEmailProvider,
      sendEmailWithRetry,
      resetEmailProvider,
      PermanentEmailError,
    } = await import("../src/lib/email/provider");

    let callCount = 0;
    setEmailProvider({
      name: "console",
      async send() {
        callCount++;
        throw new PermanentEmailError("Invalid address", 400);
      },
    });

    const result = await sendEmailWithRetry(
      {
        to: "bad@example.com",
        subject: "Permanent fail",
        html: "<p>Fail</p>",
        text: "Fail",
      },
      {
        maxRetries: 3,
        baseDelayMs: 10,
        maxDelayMs: 50,
        multiplier: 2,
      },
    );

    assert(result.success === false, "Fails on permanent error");
    assert(callCount === 1, `Only 1 attempt for permanent error (got: ${callCount})`);
    assert(
      result.error?.includes("Invalid address"),
      "Error message preserved",
    );

    resetEmailProvider();
  }

  section("Provider — exhausted retries");
  {
    const {
      setEmailProvider,
      sendEmailWithRetry,
      resetEmailProvider,
      RetryableEmailError,
    } = await import("../src/lib/email/provider");

    let callCount = 0;
    setEmailProvider({
      name: "console",
      async send() {
        callCount++;
        throw new RetryableEmailError("Always fails", 503);
      },
    });

    const result = await sendEmailWithRetry(
      {
        to: "test@example.com",
        subject: "Exhaust retries",
        html: "<p>Exhaust</p>",
        text: "Exhaust",
      },
      {
        maxRetries: 2,
        baseDelayMs: 5,
        maxDelayMs: 20,
        multiplier: 2,
      },
    );

    assert(result.success === false, "Fails after exhausting retries");
    assert(callCount === 3, `3 total attempts (1 + 2 retries) (got: ${callCount})`);
    assert(result.attempts === 3, `Reports 3 attempts (got: ${result.attempts})`);

    resetEmailProvider();
  }

  section("Provider — backoff computation");
  {
    const { computeBackoffDelay } = await import("../src/lib/email/provider");

    const config = { maxRetries: 3, baseDelayMs: 1000, maxDelayMs: 30000, multiplier: 2 };

    // Test that delays are bounded
    for (let i = 0; i < 10; i++) {
      const d0 = computeBackoffDelay(0, config);
      assert(d0 >= 0 && d0 <= 1000, `Attempt 0 delay in [0, 1000] (got: ${d0})`);

      const d1 = computeBackoffDelay(1, config);
      assert(d1 >= 0 && d1 <= 2000, `Attempt 1 delay in [0, 2000] (got: ${d1})`);

      const d5 = computeBackoffDelay(5, config);
      assert(d5 >= 0 && d5 <= 30000, `Attempt 5 delay capped at maxDelay (got: ${d5})`);
    }
  }

  // =========================================================================
  // 4. BOUNCE / COMPLAINT HANDLING
  // =========================================================================

  section("Bounce handler — process hard bounce");
  {
    const {
      processBounceEvent,
      isEmailSuppressed,
      getSuppressionEntry,
      resetSuppressionStore,
    } = await import("../src/lib/email/bounce-handler");

    resetSuppressionStore();

    await processBounceEvent({
      email: "bounced@example.com",
      type: "hard_bounce",
      reason: "Mailbox not found",
    });

    const suppressed = await isEmailSuppressed("bounced@example.com");
    assert(suppressed === true, "Hard-bounced email is suppressed");

    const entry = await getSuppressionEntry("bounced@example.com");
    assert(entry !== null, "Suppression entry exists");
    assert(entry!.type === "hard_bounce", "Entry type is hard_bounce");
    assert(entry!.reason === "Mailbox not found", "Reason preserved");

    resetSuppressionStore();
  }

  section("Bounce handler — case-insensitive lookup");
  {
    const {
      processBounceEvent,
      isEmailSuppressed,
      resetSuppressionStore,
    } = await import("../src/lib/email/bounce-handler");

    resetSuppressionStore();

    await processBounceEvent({
      email: "UPPER@Example.COM",
      type: "hard_bounce",
    });

    assert(
      await isEmailSuppressed("upper@example.com"),
      "Lowercase lookup matches uppercase entry",
    );
    assert(
      await isEmailSuppressed("UPPER@Example.COM"),
      "Original case lookup matches",
    );

    resetSuppressionStore();
  }

  section("Bounce handler — complaint suppression");
  {
    const {
      processBounceEvent,
      isEmailSuppressed,
      resetSuppressionStore,
    } = await import("../src/lib/email/bounce-handler");

    resetSuppressionStore();

    await processBounceEvent({
      email: "complainer@example.com",
      type: "complaint",
      reason: "Spam complaint",
    });

    assert(
      await isEmailSuppressed("complainer@example.com"),
      "Complained email is suppressed",
    );

    resetSuppressionStore();
  }

  section("Bounce handler — unsuppress email");
  {
    const {
      processBounceEvent,
      isEmailSuppressed,
      unsuppressEmail,
      resetSuppressionStore,
    } = await import("../src/lib/email/bounce-handler");

    resetSuppressionStore();

    await processBounceEvent({
      email: "unsup@example.com",
      type: "hard_bounce",
    });

    assert(await isEmailSuppressed("unsup@example.com"), "Initially suppressed");

    await unsuppressEmail("unsup@example.com");
    assert(
      !(await isEmailSuppressed("unsup@example.com")),
      "No longer suppressed after unsuppress",
    );

    resetSuppressionStore();
  }

  section("Bounce handler — list all suppressed");
  {
    const {
      processBounceEvent,
      listSuppressed,
      resetSuppressionStore,
    } = await import("../src/lib/email/bounce-handler");

    resetSuppressionStore();

    await processBounceEvent({ email: "a@test.com", type: "hard_bounce" });
    await processBounceEvent({ email: "b@test.com", type: "complaint" });
    await processBounceEvent({ email: "c@test.com", type: "soft_bounce" });

    const all = await listSuppressed();
    assert(all.length === 3, `3 suppressed entries (got: ${all.length})`);

    const emails = all.map((e) => e.email).sort();
    assert(
      emails.includes("a@test.com") &&
        emails.includes("b@test.com") &&
        emails.includes("c@test.com"),
      "All 3 emails in list",
    );

    resetSuppressionStore();
  }

  // =========================================================================
  // 5. WEBHOOK EVENT PARSING
  // =========================================================================

  section("Webhook parsing — Resend bounce event");
  {
    const { parseResendEvent } = await import("../src/lib/email/bounce-handler");

    const event = parseResendEvent({
      type: "email.bounced",
      data: {
        email_id: "msg_123",
        to: ["bounced@example.com"],
        created_at: "2026-02-12T10:00:00Z",
        bounce: {
          message: "550 User unknown",
        },
      },
    });

    assert(event !== null, "Parsed bounce event");
    assert(event!.type === "hard_bounce", "Type is hard_bounce");
    assert(event!.email === "bounced@example.com", "Email extracted");
    assert(event!.reason === "550 User unknown", "Reason extracted");
    assert(event!.messageId === "msg_123", "Message ID extracted");
  }

  section("Webhook parsing — Resend complaint event");
  {
    const { parseResendEvent } = await import("../src/lib/email/bounce-handler");

    const event = parseResendEvent({
      type: "email.complained",
      data: {
        email_id: "msg_456",
        to: ["complainer@example.com"],
        created_at: "2026-02-12T11:00:00Z",
      },
    });

    assert(event !== null, "Parsed complaint event");
    assert(event!.type === "complaint", "Type is complaint");
    assert(event!.email === "complainer@example.com", "Email extracted");
  }

  section("Webhook parsing — unhandled event type");
  {
    const { parseResendEvent } = await import("../src/lib/email/bounce-handler");

    const event = parseResendEvent({
      type: "email.delivered",
      data: {
        email_id: "msg_789",
        to: ["user@example.com"],
      },
    });

    assert(event === null, "Delivered event returns null (not processed)");
  }

  section("Webhook parsing — missing data");
  {
    const { parseResendEvent } = await import("../src/lib/email/bounce-handler");

    assert(parseResendEvent({ type: "email.bounced" }) === null, "No data returns null");
    assert(
      parseResendEvent({ type: "email.bounced", data: {} }) === null,
      "Empty data (no email) returns null",
    );
  }

  // =========================================================================
  // 6. WEBHOOK SIGNATURE VERIFICATION
  // =========================================================================

  section("Webhook signature — accepts unsigned in non-production");
  {
    const { verifyResendWebhook } = await import("../src/lib/email/bounce-handler");

    // No RESEND_WEBHOOK_SECRET set, and NODE_ENV is not "production"
    const original = process.env.RESEND_WEBHOOK_SECRET;
    delete process.env.RESEND_WEBHOOK_SECRET;

    const valid = await verifyResendWebhook('{"type":"test"}', {
      "svix-id": null,
      "svix-timestamp": null,
      "svix-signature": null,
    });

    assert(valid === true, "Accepts unsigned webhook in non-production");

    if (original) process.env.RESEND_WEBHOOK_SECRET = original;
  }

  section("Webhook signature — rejects missing headers when secret is set");
  {
    const { verifyResendWebhook } = await import("../src/lib/email/bounce-handler");

    const original = process.env.RESEND_WEBHOOK_SECRET;
    process.env.RESEND_WEBHOOK_SECRET = "whsec_dGVzdHNlY3JldA==";

    const valid = await verifyResendWebhook('{"type":"test"}', {
      "svix-id": null,
      "svix-timestamp": null,
      "svix-signature": null,
    });

    assert(valid === false, "Rejects when headers missing and secret is set");

    if (original) {
      process.env.RESEND_WEBHOOK_SECRET = original;
    } else {
      delete process.env.RESEND_WEBHOOK_SECRET;
    }
  }

  // =========================================================================
  // 7. HIGH-LEVEL SEND FUNCTIONS
  // =========================================================================

  section("Send verification email — happy path");
  {
    const { setEmailProvider, resetEmailProvider } = await import(
      "../src/lib/email/provider"
    );
    const { resetSuppressionStore } = await import(
      "../src/lib/email/bounce-handler"
    );
    const { sendVerificationEmail } = await import("../src/lib/email/send");

    resetEmailProvider();
    resetSuppressionStore();

    let capturedPayload: any = null;
    setEmailProvider({
      name: "console",
      async send(payload) {
        capturedPayload = payload;
        return { messageId: "test_verify_1" };
      },
    });

    const result = await sendVerificationEmail({
      userId: "user_1",
      email: "alice@example.com",
      name: "Alice",
      token: "raw_token_abc",
      locale: "en",
    });

    assert(result.success === true, "Verification email succeeds");
    assert(result.suppressed === false, "Not suppressed");
    assert(result.messageId === "test_verify_1", "Message ID returned");
    assert(capturedPayload !== null, "Payload was captured");
    assert(
      capturedPayload.to === "alice@example.com",
      "Correct recipient",
    );
    assert(
      capturedPayload.subject === "Verify your MuseStream email",
      `Correct subject (got: ${capturedPayload.subject})`,
    );
    assert(
      capturedPayload.html.includes("raw_token_abc"),
      "Token in HTML body",
    );
    assert(
      capturedPayload.text.includes("raw_token_abc"),
      "Token in plain text",
    );
    assert(
      capturedPayload.html.includes("Hi Alice,"),
      "Personalized greeting in HTML",
    );

    resetEmailProvider();
    resetSuppressionStore();
  }

  section("Send verification email — suppressed address");
  {
    const { setEmailProvider, resetEmailProvider } = await import(
      "../src/lib/email/provider"
    );
    const {
      processBounceEvent,
      resetSuppressionStore,
    } = await import("../src/lib/email/bounce-handler");
    const { sendVerificationEmail } = await import("../src/lib/email/send");

    resetEmailProvider();
    resetSuppressionStore();

    // Suppress the address first
    await processBounceEvent({
      email: "bounced@example.com",
      type: "hard_bounce",
    });

    let sendCalled = false;
    setEmailProvider({
      name: "console",
      async send() {
        sendCalled = true;
        return { messageId: "should_not_reach" };
      },
    });

    const result = await sendVerificationEmail({
      userId: "user_2",
      email: "bounced@example.com",
      token: "token_xyz",
    });

    assert(result.success === false, "Suppressed address fails");
    assert(result.suppressed === true, "Reports suppressed");
    assert(sendCalled === false, "Provider send was NOT called");
    assert(result.attempts === 0, "Zero attempts for suppressed");

    resetEmailProvider();
    resetSuppressionStore();
  }

  section("Send password reset email — happy path with locale");
  {
    const { setEmailProvider, resetEmailProvider } = await import(
      "../src/lib/email/provider"
    );
    const { resetSuppressionStore } = await import(
      "../src/lib/email/bounce-handler"
    );
    const { sendPasswordResetEmail } = await import("../src/lib/email/send");

    resetEmailProvider();
    resetSuppressionStore();

    let capturedPayload: any = null;
    setEmailProvider({
      name: "console",
      async send(payload) {
        capturedPayload = payload;
        return { messageId: "test_reset_1" };
      },
    });

    const result = await sendPasswordResetEmail({
      userId: "user_3",
      email: "bob@example.com",
      token: "reset_token_def",
      locale: "fr",
      ipAddress: "10.0.0.1",
    });

    assert(result.success === true, "Reset email succeeds");
    assert(result.suppressed === false, "Not suppressed");
    assert(capturedPayload !== null, "Payload captured");
    assert(
      capturedPayload.subject === "Réinitialisez votre mot de passe MuseStream",
      `French subject (got: ${capturedPayload.subject})`,
    );
    assert(
      capturedPayload.html.includes("reset_token_def"),
      "Token in HTML body",
    );
    assert(
      capturedPayload.html.includes("10.0.0.1"),
      "IP address in HTML body",
    );
    assert(
      capturedPayload.text.includes("10.0.0.1"),
      "IP address in plain text",
    );

    resetEmailProvider();
    resetSuppressionStore();
  }

  section("Send password reset email — suppressed address");
  {
    const { setEmailProvider, resetEmailProvider } = await import(
      "../src/lib/email/provider"
    );
    const {
      processBounceEvent,
      resetSuppressionStore,
    } = await import("../src/lib/email/bounce-handler");
    const { sendPasswordResetEmail } = await import("../src/lib/email/send");

    resetEmailProvider();
    resetSuppressionStore();

    await processBounceEvent({
      email: "complained@example.com",
      type: "complaint",
    });

    let sendCalled = false;
    setEmailProvider({
      name: "console",
      async send() {
        sendCalled = true;
        return { messageId: "nope" };
      },
    });

    const result = await sendPasswordResetEmail({
      userId: "user_4",
      email: "complained@example.com",
      token: "token_zzz",
    });

    assert(result.success === false, "Complained address fails");
    assert(result.suppressed === true, "Reports suppressed");
    assert(sendCalled === false, "Provider not called");

    resetEmailProvider();
    resetSuppressionStore();
  }

  // =========================================================================
  // 8. ROUTE INTEGRATION (static analysis)
  // =========================================================================

  section("Route integration — register route uses sendVerificationEmail");
  {
    const registerSrc = readFileSync(
      join(__dirname, "../src/app/api/auth/register/route.ts"),
      "utf-8",
    );

    assert(
      registerSrc.includes('import { sendVerificationEmail }'),
      "Register imports sendVerificationEmail",
    );
    assert(
      registerSrc.includes("sendVerificationEmail("),
      "Register calls sendVerificationEmail",
    );
    assert(
      !registerSrc.includes("// TODO: Send verification email"),
      "Register TODO is removed",
    );
    assert(
      registerSrc.includes("locale"),
      "Register accepts locale parameter",
    );
    assert(
      registerSrc.includes("emailSent"),
      "Register returns emailSent field",
    );
  }

  section("Route integration — reset-password route uses sendPasswordResetEmail");
  {
    const resetSrc = readFileSync(
      join(__dirname, "../src/app/api/auth/reset-password/route.ts"),
      "utf-8",
    );

    assert(
      resetSrc.includes('import { sendPasswordResetEmail }'),
      "Reset imports sendPasswordResetEmail",
    );
    assert(
      resetSrc.includes("sendPasswordResetEmail("),
      "Reset calls sendPasswordResetEmail",
    );
    assert(
      !resetSrc.includes("// TODO: Send email via email service"),
      "Reset TODO is removed",
    );
    assert(
      resetSrc.includes("locale"),
      "Reset accepts locale parameter",
    );
    assert(
      resetSrc.includes("ipAddress"),
      "Reset passes IP address",
    );
  }

  section("Route integration — webhook endpoint exists");
  {
    const webhookSrc = readFileSync(
      join(__dirname, "../src/app/api/webhooks/email/route.ts"),
      "utf-8",
    );

    assert(
      webhookSrc.includes("verifyResendWebhook"),
      "Webhook verifies signature",
    );
    assert(
      webhookSrc.includes("parseResendEvent"),
      "Webhook parses Resend events",
    );
    assert(
      webhookSrc.includes("processBounceEvent"),
      "Webhook processes bounce events",
    );
    assert(
      webhookSrc.includes("401"),
      "Webhook returns 401 for invalid signature",
    );
  }

  // =========================================================================
  // 9. TOKEN LINK LIFECYCLE (URL construction)
  // =========================================================================

  section("Token link lifecycle — verification URL construction");
  {
    const { setEmailProvider, resetEmailProvider } = await import(
      "../src/lib/email/provider"
    );
    const { resetSuppressionStore } = await import(
      "../src/lib/email/bounce-handler"
    );
    const { sendVerificationEmail } = await import("../src/lib/email/send");

    resetEmailProvider();
    resetSuppressionStore();

    let capturedHtml = "";
    setEmailProvider({
      name: "console",
      async send(payload) {
        capturedHtml = payload.html;
        return { messageId: "url_test" };
      },
    });

    // Token with special characters
    const specialToken = "abc+def/ghi=";
    await sendVerificationEmail({
      userId: "user_url",
      email: "test@example.com",
      token: specialToken,
    });

    assert(
      capturedHtml.includes(encodeURIComponent(specialToken)),
      "Token is URL-encoded in verification link",
    );
    assert(
      capturedHtml.includes("/api/auth/verify-email?token="),
      "Verification URL path is correct",
    );

    resetEmailProvider();
    resetSuppressionStore();
  }

  section("Token link lifecycle — reset URL construction");
  {
    const { setEmailProvider, resetEmailProvider } = await import(
      "../src/lib/email/provider"
    );
    const { resetSuppressionStore } = await import(
      "../src/lib/email/bounce-handler"
    );
    const { sendPasswordResetEmail } = await import("../src/lib/email/send");

    resetEmailProvider();
    resetSuppressionStore();

    let capturedHtml = "";
    setEmailProvider({
      name: "console",
      async send(payload) {
        capturedHtml = payload.html;
        return { messageId: "url_test_2" };
      },
    });

    await sendPasswordResetEmail({
      userId: "user_url2",
      email: "test@example.com",
      token: "reset_token_xyz",
    });

    assert(
      capturedHtml.includes("/auth/reset-password?token="),
      "Reset URL path is correct",
    );
    assert(
      capturedHtml.includes("reset_token_xyz"),
      "Reset token appears in URL",
    );

    resetEmailProvider();
    resetSuppressionStore();
  }

  // =========================================================================
  // 10. PROVIDER MODULE STRUCTURE
  // =========================================================================

  section("Module structure — email provider exports");
  {
    const provider = await import("../src/lib/email/provider");

    assert(typeof provider.getEmailProvider === "function", "getEmailProvider exported");
    assert(typeof provider.resetEmailProvider === "function", "resetEmailProvider exported");
    assert(typeof provider.setEmailProvider === "function", "setEmailProvider exported");
    assert(typeof provider.sendEmailWithRetry === "function", "sendEmailWithRetry exported");
    assert(typeof provider.computeBackoffDelay === "function", "computeBackoffDelay exported");
    assert(typeof provider.RetryableEmailError === "function", "RetryableEmailError exported");
    assert(typeof provider.PermanentEmailError === "function", "PermanentEmailError exported");
    assert(provider.DEFAULT_RETRY_CONFIG !== undefined, "DEFAULT_RETRY_CONFIG exported");
    assert(provider.DEFAULT_RETRY_CONFIG.maxRetries === 3, "Default maxRetries is 3");
  }

  section("Module structure — bounce handler exports");
  {
    const bounce = await import("../src/lib/email/bounce-handler");

    assert(typeof bounce.processBounceEvent === "function", "processBounceEvent exported");
    assert(typeof bounce.isEmailSuppressed === "function", "isEmailSuppressed exported");
    assert(typeof bounce.getSuppressionEntry === "function", "getSuppressionEntry exported");
    assert(typeof bounce.unsuppressEmail === "function", "unsuppressEmail exported");
    assert(typeof bounce.listSuppressed === "function", "listSuppressed exported");
    assert(typeof bounce.verifyResendWebhook === "function", "verifyResendWebhook exported");
    assert(typeof bounce.parseResendEvent === "function", "parseResendEvent exported");
    assert(typeof bounce.resetSuppressionStore === "function", "resetSuppressionStore exported");
  }

  section("Module structure — templates exports");
  {
    const templates = await import("../src/lib/email/templates");

    assert(typeof templates.verificationEmail === "function", "verificationEmail exported");
    assert(typeof templates.passwordResetEmail === "function", "passwordResetEmail exported");
    assert(Array.isArray(templates.SUPPORTED_LOCALES), "SUPPORTED_LOCALES exported");
    assert(templates.localeStrings !== undefined, "localeStrings exported");
  }

  section("Module structure — send exports");
  {
    const send = await import("../src/lib/email/send");

    assert(typeof send.sendVerificationEmail === "function", "sendVerificationEmail exported");
    assert(typeof send.sendPasswordResetEmail === "function", "sendPasswordResetEmail exported");
  }

  // =========================================================================
  // 11. EDGE CASES
  // =========================================================================

  section("Edge cases — all locales produce valid HTML");
  {
    const { verificationEmail, passwordResetEmail, SUPPORTED_LOCALES } =
      await import("../src/lib/email/templates");

    for (const locale of SUPPORTED_LOCALES) {
      const v = verificationEmail({
        locale,
        verifyUrl: "https://test.com/v",
        expiresInHours: 24,
      });
      const r = passwordResetEmail({
        locale,
        resetUrl: "https://test.com/r",
        expiresInMinutes: 60,
      });

      assert(
        v.html.includes("<!DOCTYPE html>") && v.html.includes("</html>"),
        `${locale} verification HTML is well-formed`,
      );
      assert(
        r.html.includes("<!DOCTYPE html>") && r.html.includes("</html>"),
        `${locale} reset HTML is well-formed`,
      );
      assert(v.subject.length > 0, `${locale} verification subject non-empty`);
      assert(r.subject.length > 0, `${locale} reset subject non-empty`);
      assert(v.text.length > 0, `${locale} verification text non-empty`);
      assert(r.text.length > 0, `${locale} reset text non-empty`);
    }
  }

  section("Edge cases — tags passed through to provider");
  {
    const { setEmailProvider, resetEmailProvider } = await import(
      "../src/lib/email/provider"
    );
    const { resetSuppressionStore } = await import(
      "../src/lib/email/bounce-handler"
    );
    const { sendVerificationEmail, sendPasswordResetEmail } = await import(
      "../src/lib/email/send"
    );

    resetEmailProvider();
    resetSuppressionStore();

    const capturedTags: any[] = [];
    setEmailProvider({
      name: "console",
      async send(payload) {
        capturedTags.push(payload.tags);
        return { messageId: "tags_test" };
      },
    });

    await sendVerificationEmail({
      userId: "u",
      email: "t@t.com",
      token: "tok",
      locale: "es",
    });

    await sendPasswordResetEmail({
      userId: "u",
      email: "t@t.com",
      token: "tok",
      locale: "fr",
    });

    assert(capturedTags.length === 2, "Two emails sent");
    assert(
      capturedTags[0]?.some((t: any) => t.name === "type" && t.value === "verification"),
      "Verification tag present",
    );
    assert(
      capturedTags[0]?.some((t: any) => t.name === "locale" && t.value === "es"),
      "Locale tag (es) present",
    );
    assert(
      capturedTags[1]?.some((t: any) => t.name === "type" && t.value === "password_reset"),
      "Password reset tag present",
    );
    assert(
      capturedTags[1]?.some((t: any) => t.name === "locale" && t.value === "fr"),
      "Locale tag (fr) present",
    );

    resetEmailProvider();
    resetSuppressionStore();
  }

  // =========================================================================
  // SUMMARY
  // =========================================================================

  console.log(`\n${"═".repeat(60)}`);
  console.log(
    `  RESULTS: ${passed} passed, ${failed} failed (${totalAssertions} assertions)`,
  );
  console.log(`${"═".repeat(60)}`);

  if (failed > 0) {
    console.error(`\n❌ ${failed} test(s) FAILED\n`);
  } else {
    console.log(`\n✅ All ${passed} tests passed\n`);
  }



    expect(failed).toBe(0);
  });
});
