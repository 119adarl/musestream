/**
 * =============================================================================
 * EMAIL PROVIDER ABSTRACTION — Resend (primary) + SMTP (fallback)
 * =============================================================================
 *
 * Provides a unified interface for sending transactional email with:
 *
 *   1. **Resend** (primary) — Modern API, excellent deliverability, built-in
 *      bounce/complaint webhooks. Requires `RESEND_API_KEY`.
 *
 *   2. **SMTP** (fallback) — Standard SMTP via nodemailer. Activated when
 *      Resend is unavailable or as an explicit fallback. Requires
 *      `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`.
 *
 *   3. **Console** (development) — Logs emails to stdout. Used when no
 *      provider is configured or `NODE_ENV === "development"`.
 *
 * Retry strategy:
 *   - Exponential backoff with jitter (base=500ms, multiplier=2, max=30s)
 *   - Up to 3 retries for transient failures (5xx, network errors)
 *   - No retry for 4xx errors (bad request, invalid address, etc.)
 *
 * Environment variables:
 *   RESEND_API_KEY        — Resend API key (starts with "re_")
 *   EMAIL_FROM            — Sender address (default: noreply@musestream.app)
 *   EMAIL_REPLY_TO        — Reply-to address (optional)
 *   SMTP_HOST             — SMTP server hostname
 *   SMTP_PORT             — SMTP server port (default: 587)
 *   SMTP_USER             — SMTP username
 *   SMTP_PASS             — SMTP password
 *   SMTP_SECURE           — Use TLS (default: false for port 587)
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  /** Custom headers (e.g., for tracking) */
  headers?: Record<string, string>;
  /** Tags for analytics (Resend feature) */
  tags?: Array<{ name: string; value: string }>;
}

export interface SendResult {
  success: boolean;
  provider: "resend" | "smtp" | "console";
  messageId?: string;
  error?: string;
  attempts: number;
}

export interface EmailProvider {
  name: "resend" | "smtp" | "console";
  send(payload: EmailPayload): Promise<{ messageId?: string }>;
}

// =============================================================================
// RETRY CONFIGURATION
// =============================================================================

export interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  multiplier: number;
}

export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelayMs: 500,
  maxDelayMs: 30_000,
  multiplier: 2,
};

/**
 * Compute delay for attempt N with exponential backoff + jitter.
 * Public for testing.
 */
export function computeBackoffDelay(
  attempt: number,
  config: RetryConfig = DEFAULT_RETRY_CONFIG,
): number {
  const exponential = config.baseDelayMs * Math.pow(config.multiplier, attempt);
  const capped = Math.min(exponential, config.maxDelayMs);
  // Full jitter: random value between 0 and capped
  return Math.floor(Math.random() * capped);
}

/** Returns true if the error is transient and should be retried. */
function isRetryableError(error: unknown): boolean {
  if (error instanceof RetryableEmailError) return true;

  // HTTP-like status codes
  if (error && typeof error === "object" && "statusCode" in error) {
    const code = (error as { statusCode: number }).statusCode;
    // 5xx = server error (retryable), 429 = rate limit (retryable)
    return code >= 500 || code === 429;
  }

  // Network errors
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes("econnrefused") ||
      msg.includes("econnreset") ||
      msg.includes("etimedout") ||
      msg.includes("fetch failed") ||
      msg.includes("socket hang up")
    );
  }

  return false;
}

/** Marker class for retryable errors thrown by providers */
export class RetryableEmailError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
  ) {
    super(message);
    this.name = "RetryableEmailError";
  }
}

/** Non-retryable error (4xx, invalid address, etc.) */
export class PermanentEmailError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
  ) {
    super(message);
    this.name = "PermanentEmailError";
  }
}

// =============================================================================
// PROVIDER: RESEND
// =============================================================================

function createResendProvider(apiKey: string): EmailProvider {
  const RESEND_API = "https://api.resend.com/emails";

  return {
    name: "resend",

    async send(payload: EmailPayload): Promise<{ messageId?: string }> {
      const fromAddress = process.env.EMAIL_FROM || "MuseStream <noreply@musestream.app>";

      const body: Record<string, unknown> = {
        from: fromAddress,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      };

      if (payload.replyTo || process.env.EMAIL_REPLY_TO) {
        body.reply_to = payload.replyTo || process.env.EMAIL_REPLY_TO;
      }

      if (payload.headers) {
        body.headers = payload.headers;
      }

      if (payload.tags?.length) {
        body.tags = payload.tags;
      }

      const response = await fetch(RESEND_API, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => "unknown");

        if (response.status >= 500 || response.status === 429) {
          throw new RetryableEmailError(
            `Resend ${response.status}: ${errorBody}`,
            response.status,
          );
        }

        throw new PermanentEmailError(
          `Resend ${response.status}: ${errorBody}`,
          response.status,
        );
      }

      const data = (await response.json()) as { id?: string };
      return { messageId: data.id };
    },
  };
}

// =============================================================================
// PROVIDER: SMTP (via nodemailer)
// =============================================================================

function createSmtpProvider(): EmailProvider {
  return {
    name: "smtp",

    async send(payload: EmailPayload): Promise<{ messageId?: string }> {
      // Dynamic import to avoid requiring nodemailer when using Resend
      const nodemailer = await import("nodemailer");

      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || "587", 10),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
        // Connection timeout
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 30_000,
      });

      try {
        const info = await transport.sendMail({
          from: process.env.EMAIL_FROM || "MuseStream <noreply@musestream.app>",
          to: payload.to,
          subject: payload.subject,
          html: payload.html,
          text: payload.text,
          replyTo: payload.replyTo || process.env.EMAIL_REPLY_TO,
          headers: payload.headers,
        });

        return { messageId: info.messageId };
      } catch (error) {
        // Classify SMTP errors
        const msg = error instanceof Error ? error.message : String(error);

        if (
          msg.includes("ECONNREFUSED") ||
          msg.includes("ECONNRESET") ||
          msg.includes("ETIMEDOUT") ||
          msg.includes("socket hang up")
        ) {
          throw new RetryableEmailError(msg);
        }

        throw new PermanentEmailError(msg);
      } finally {
        transport.close();
      }
    },
  };
}

// =============================================================================
// PROVIDER: CONSOLE (development/testing)
// =============================================================================

function createConsoleProvider(): EmailProvider {
  return {
    name: "console",

    async send(payload: EmailPayload): Promise<{ messageId?: string }> {
      const id = `console_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      console.log(`\n${"=".repeat(60)}`);
      console.log(`📧 EMAIL (console provider)`);
      console.log(`${"=".repeat(60)}`);
      console.log(`To:      ${payload.to}`);
      console.log(`Subject: ${payload.subject}`);
      console.log(`ID:      ${id}`);
      console.log(`${"─".repeat(60)}`);
      console.log(payload.text);
      console.log(`${"=".repeat(60)}\n`);

      return { messageId: id };
    },
  };
}

// =============================================================================
// PROVIDER SELECTION
// =============================================================================

let _cachedProvider: EmailProvider | null = null;

/**
 * Get the active email provider.
 *
 * Priority:
 *   1. Resend (if RESEND_API_KEY is set)
 *   2. SMTP (if SMTP_HOST is set)
 *   3. Console (fallback / development)
 */
export function getEmailProvider(): EmailProvider {
  if (_cachedProvider) return _cachedProvider;

  if (process.env.RESEND_API_KEY) {
    _cachedProvider = createResendProvider(process.env.RESEND_API_KEY);
    console.log("[Email] Using Resend provider");
    return _cachedProvider;
  }

  if (process.env.SMTP_HOST) {
    _cachedProvider = createSmtpProvider();
    console.log("[Email] Using SMTP provider");
    return _cachedProvider;
  }

  _cachedProvider = createConsoleProvider();
  if (process.env.NODE_ENV !== "test") {
    console.warn("[Email] No email provider configured — using console provider");
  }
  return _cachedProvider;
}

/** Reset cached provider (for testing). */
export function resetEmailProvider(): void {
  _cachedProvider = null;
}

/** Override with a custom provider (for testing). */
export function setEmailProvider(provider: EmailProvider): void {
  _cachedProvider = provider;
}

// =============================================================================
// SEND WITH RETRY
// =============================================================================

/**
 * Send an email with retry/backoff.
 *
 * Tries the primary provider up to (1 + maxRetries) times with exponential
 * backoff + jitter. Non-retryable errors fail immediately.
 *
 * Returns a SendResult with attempt count and provider used.
 */
export async function sendEmailWithRetry(
  payload: EmailPayload,
  retryConfig: RetryConfig = DEFAULT_RETRY_CONFIG,
): Promise<SendResult> {
  const provider = getEmailProvider();
  let lastError: unknown;

  for (let attempt = 0; attempt <= retryConfig.maxRetries; attempt++) {
    try {
      // Wait before retry (not on first attempt)
      if (attempt > 0) {
        const delay = computeBackoffDelay(attempt - 1, retryConfig);
        await sleep(delay);
      }

      const result = await provider.send(payload);

      return {
        success: true,
        provider: provider.name,
        messageId: result.messageId,
        attempts: attempt + 1,
      };
    } catch (error) {
      lastError = error;

      // Don't retry permanent errors
      if (!isRetryableError(error)) {
        console.error(
          `[Email] Permanent error sending to ${payload.to} (attempt ${attempt + 1}):`,
          error instanceof Error ? error.message : error,
        );
        break;
      }

      console.warn(
        `[Email] Transient error sending to ${payload.to} (attempt ${attempt + 1}/${retryConfig.maxRetries + 1}):`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  return {
    success: false,
    provider: provider.name,
    error: lastError instanceof Error ? lastError.message : String(lastError),
    attempts: retryConfig.maxRetries + 1,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
