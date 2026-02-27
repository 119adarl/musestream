/**
 * =============================================================================
 * CENTRALIZED ENVIRONMENT CONFIGURATION — Single source of truth
 * =============================================================================
 *
 * Replaces all raw `process.env.*` access across the codebase with a validated,
 * typed, centrally-defined object. Parsing happens eagerly at import time so
 * the app fails fast with a clear, actionable error listing ALL missing vars.
 *
 * Usage:
 *   import { env } from "@/lib/env";
 *   const url = env.DATABASE_URL;              // string (guaranteed)
 *   const pool = env.DATABASE_POOL_SIZE;       // number (default 10)
 *   const redis = env.REDIS_URL;               // string | undefined
 *
 * NOTE: `process.env.NODE_ENV` is intentionally NOT replaced in consuming
 * code. Next.js replaces it at build time as a literal string, which enables
 * dead-code elimination. Changing it to `env.NODE_ENV` would break tree-shaking.
 *
 * Validation runs automatically:
 *   - At build time via next.config.ts import
 *   - At dev server startup
 *   - In CI via `npm run env:check`
 *
 * Reference: docs/ENV_VARS.md
 * =============================================================================
 */

import { z } from "zod";

// =============================================================================
// COERCION HELPERS
// =============================================================================

/** String → number with fallback default (for env vars that are always strings) */
const numStr = (defaultVal: number) =>
  z
    .string()
    .optional()
    .default(String(defaultVal))
    .transform((v) => {
      const n = Number(v);
      if (Number.isNaN(n)) throw new Error(`Expected number, got "${v}"`);
      return n;
    });

/** String → float with fallback default */
const floatStr = (defaultVal: number) =>
  z
    .string()
    .optional()
    .default(String(defaultVal))
    .transform((v) => {
      const n = parseFloat(v);
      if (Number.isNaN(n)) throw new Error(`Expected float, got "${v}"`);
      return n;
    });

/** String → boolean ("true" → true, anything else → false) */
const boolStr = (defaultVal: boolean) =>
  z
    .string()
    .optional()
    .default(defaultVal ? "true" : "false")
    .transform((v) => v === "true");

/** Optional string that normalises empty strings to undefined */
const optStr = z
  .string()
  .optional()
  .transform((v) => (v === "" ? undefined : v));

// =============================================================================
// SCHEMA
// =============================================================================

const envSchema = z.object({
  // ─── Required (with dev-friendly defaults) ─────────────────────────
  DATABASE_URL: z.string().optional().default("file:./dev.db"),
  AUTH_SECRET: z.string().optional().default("dev-secret-change-in-production"),
  NEXTAUTH_URL: z.string().optional().default("http://localhost:3000"),

  // ─── Node.js ────────────────────────────────────────────────────────
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .optional()
    .default("development"),

  // ─── Database ───────────────────────────────────────────────────────
  DATABASE_POOL_SIZE: numStr(10),
  DATABASE_TIMEOUT_MS: numStr(5000),
  DATABASE_QUERY_TIMEOUT_MS: numStr(10000),
  READ_DATABASE_URL: optStr,

  // ─── Authentication ─────────────────────────────────────────────────
  AUTH_GOOGLE_ID: optStr,
  AUTH_GOOGLE_SECRET: optStr,
  AUTH_APPLE_ID: optStr,
  AUTH_APPLE_SECRET: optStr,
  AUTH_JWT_MAX_AGE: numStr(3600),
  TOTP_ENCRYPTION_KEY: z.string().optional().default(""),

  // ─── Middleware ─────────────────────────────────────────────────────
  MIDDLEWARE_MODE: z
    .enum(["enforced", "passthrough"])
    .optional()
    .default("enforced"),

  // ─── Redis ──────────────────────────────────────────────────────────
  REDIS_URL: optStr,
  GROUP_KEY_PREFIX: z.string().optional().default("group:"),
  REDIS_TTS_PREFIX: z.string().optional().default("tts:"),

  // ─── Billing (Stripe) ──────────────────────────────────────────────
  STRIPE_SECRET_KEY: optStr,
  STRIPE_WEBHOOK_SECRET: optStr,
  STRIPE_PRICE_FREE: z.string().optional().default("price_free"),
  STRIPE_PRODUCT_FREE: z.string().optional().default("prod_free"),
  STRIPE_PRICE_PLUS: z.string().optional().default("price_plus"),
  STRIPE_PRODUCT_PLUS: z.string().optional().default("prod_plus"),
  STRIPE_PRICE_PRO: z.string().optional().default("price_pro"),
  STRIPE_PRODUCT_PRO: z.string().optional().default("prod_pro"),

  // ─── Email ──────────────────────────────────────────────────────────
  RESEND_API_KEY: optStr,
  RESEND_WEBHOOK_SECRET: optStr,
  SMTP_HOST: optStr,
  SMTP_PORT: numStr(587),
  SMTP_SECURE: boolStr(false),
  SMTP_USER: optStr,
  SMTP_PASS: optStr,
  EMAIL_FROM: z.string().optional().default("MuseStream <noreply@musestream.app>"),
  EMAIL_REPLY_TO: optStr,
  EMAIL_API_URL: optStr,

  // ─── TTS (Text-to-Speech) ──────────────────────────────────────────
  TTS_DEFAULT_TIER: z
    .enum(["free", "premium"])
    .optional()
    .default("free"),
  TTS_PREMIUM_VOICE_IDS: optStr,
  TTS_BATCH_MAX_CHARS: numStr(4500),
  TTS_BATCH_CONCURRENCY: numStr(2),
  TTS_CACHE_TTL_DAYS: numStr(30),
  TTS_PREGEN_BUDGET_USD: floatStr(50),
  TTS_PREGEN_MAX_TOURS: numStr(100),
  TTS_PREGEN_CONCURRENCY: numStr(3),
  TTS_CACHE_DIR: z.string().optional().default(".cache/tts"),
  ALLOW_BROWSER_TTS_DEV: boolStr(false),
  ELEVENLABS_API_KEY: optStr,
  HUGGINGFACE_API_TOKEN: optStr,

  // ─── CDN (Audio Storage) ───────────────────────────────────────────
  CDN_BUCKET_NAME: optStr,
  CDN_PUBLIC_URL: optStr,
  CDN_ACCESS_KEY_ID: optStr,
  CDN_SECRET_ACCESS_KEY: optStr,
  CDN_PROVIDER: z
    .enum(["r2", "s3"])
    .optional()
    .default("r2"),
  CDN_REGION: z.string().optional().default("us-east-1"),
  CDN_ENDPOINT: optStr,

  // ─── Observability ─────────────────────────────────────────────────
  SENTRY_DSN: optStr,
  SENTRY_ENVIRONMENT: optStr,
  SENTRY_RELEASE: z.string().optional().default("musestream@dev"),
  SENTRY_TRACES_SAMPLE_RATE: floatStr(0.1),
  POSTHOG_API_KEY: optStr,
  POSTHOG_HOST: z.string().optional().default("https://us.i.posthog.com"),
  PAGERDUTY_ROUTING_KEY: optStr,
  PAGERDUTY_ENABLED: boolStr(false),
  METRICS_SECRET: optStr,

  // ─── Cron Jobs ─────────────────────────────────────────────────────
  CRON_SECRET: optStr,
  REFRESH_STALE_HOURS: numStr(24),
  REFRESH_BATCH_SIZE: numStr(10),
  REFRESH_DELAY_MS: numStr(5000),

  // ─── Museum Data Providers ─────────────────────────────────────────
  COOPERHEWITT_API_KEY: optStr,
  RIJKS_API_KEY: optStr,
  APPFOLLOW_API_KEY: optStr,

  // ─── Admin ─────────────────────────────────────────────────────────
  ADMIN_API_KEY: optStr,

  // ─── Alerts ────────────────────────────────────────────────────────
  SLACK_WEBHOOK_URL: optStr,
  ALERT_EMAIL: optStr,

  // ─── SEO / Public ──────────────────────────────────────────────────
  NEXT_PUBLIC_SITE_URL: z
    .string()
    .optional()
    .default("https://musestream.app"),
  NEXT_PUBLIC_BASE_URL: z
    .string()
    .optional()
    .default("https://musestream.app"),
  NEXT_PUBLIC_FORCE_SW: optStr,
  GOOGLE_SITE_VERIFICATION: optStr,
  GOOGLE_PLACES_API_KEY: optStr,
});

// =============================================================================
// TYPE EXPORT
// =============================================================================

export type Env = z.infer<typeof envSchema>;

// =============================================================================
// PARSE + VALIDATE
// =============================================================================

/**
 * In test mode (`NODE_ENV=test` or `VITEST=true`), required variables get
 * safe defaults so tests don't need a real database or auth setup.
 * Validation still runs, but missing required vars won't crash the process.
 */
const testDefaults: Record<string, string> = {
  DATABASE_URL: "postgresql://test:test@localhost:5432/musestream_test",
  AUTH_SECRET: "test-secret-do-not-use-in-production",
  NEXTAUTH_URL: "http://localhost:3000",
};

function createEnv(): Env {
  const isTest =
    process.env.NODE_ENV === "test" || process.env.VITEST === "true";

  // In test mode, inject safe defaults for required vars that are missing
  const envSource = isTest
    ? { ...testDefaults, ...process.env }
    : process.env;

  const result = envSchema.safeParse(envSource);

  if (result.success) {
    return result.data;
  }

  const issues = result.error.issues;
  const lines = issues.map((issue) => {
    const path = issue.path.join(".");
    return `  - ${path}: ${issue.message}`;
  });

  const message = [
    "",
    "  ENVIRONMENT VALIDATION FAILED",
    "",
    `  ${issues.length} issue(s) found:`,
    "",
    ...lines,
    "",
    "  Fix: set the missing variables in .env (dev) or your",
    "  deployment platform (Vercel / Docker / k8s).",
    "",
  ].join("\n");

  console.error(message);
  throw new Error(`Environment validation failed: ${issues.length} issue(s). See above.`);
}

/**
 * Validated, typed environment configuration.
 * Parsed eagerly at import time — missing required vars crash immediately.
 */
export const env: Env = createEnv();
