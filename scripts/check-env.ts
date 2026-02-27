/**
 * =============================================================================
 * ENV VALIDATION CHECK — Run at build time or in CI
 * =============================================================================
 *
 * Imports src/lib/env.ts which eagerly validates ALL environment variables
 * via Zod. If any required variable is missing or malformed, this script
 * exits with a non-zero code and a clear, actionable error message listing
 * ALL problems at once.
 *
 * Usage:
 *   npm run env:check          # Validates current .env.local / env vars
 *   npx tsx scripts/check-env.ts  # Direct invocation
 *
 * CI usage:
 *   Set required env vars in the workflow, then run `npm run env:check`
 *   before `next build` to catch missing config early.
 *
 * =============================================================================
 */

// Use relative import — tsx doesn't resolve @/* path aliases by default
import "../src/lib/env";

console.log("✅ Environment validation passed — all variables are valid.");
