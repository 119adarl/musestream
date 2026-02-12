/**
 * =============================================================================
 * CHECKLY — Synthetic monitoring from 10 global locations
 * =============================================================================
 *
 * Uptime and API health checks running every 5 minutes from:
 *   US East, US West, EU West, EU Central, Asia Pacific (Singapore),
 *   Asia Pacific (Tokyo), South America, Australia, UK, Canada
 *
 * Checks:
 *   1. Homepage availability (HTTP 200)
 *   2. Tour generation API (POST, validates response shape)
 *   3. TTS API health (HEAD check)
 *   4. Auth endpoints (login page loads)
 *   5. Stripe webhook endpoint (accepts POST)
 *   6. Database health (via /api/health)
 *   7. Real-time metrics endpoint
 *   8. Museum discovery API
 *
 * Alerting:
 *   - PagerDuty for critical (homepage/tour gen down)
 *   - Slack for warnings (degraded latency)
 *   - Email digest for weekly summary
 *
 * Environment variables:
 *   CHECKLY_API_KEY         — Checkly API key
 *   CHECKLY_ACCOUNT_ID      — Checkly account ID
 */

import { defineConfig } from "checkly";
import { Frequency, RetryStrategyBuilder } from "checkly/constructs";

export default defineConfig({
  projectName: "MuseStream",
  logicalId: "musestream-monitoring",
  repoUrl: "https://github.com/musestream/musestream",

  checks: {
    // Global check defaults
    activated: true,
    muted: false,
    runtimeId: "2024.02",
    frequency: Frequency.EVERY_5M,
    locations: [
      "us-east-1",      // Virginia
      "us-west-1",      // N. California
      "eu-west-1",      // Ireland
      "eu-central-1",   // Frankfurt
      "ap-southeast-1", // Singapore
      "ap-northeast-1", // Tokyo
      "sa-east-1",      // São Paulo
      "ap-southeast-2", // Sydney
      "eu-west-2",      // London
      "ca-central-1",   // Canada
    ],
    tags: ["production", "musestream"],
    retryStrategy: RetryStrategyBuilder.fixedStrategy({
      baseBackoffSeconds: 10,
      maxRetries: 2,
      sameRegion: true,
    }),

    browserChecks: {
      testMatch: "**/checks/**/*.check.ts",
    },
  },

  cli: {
    runLocation: "us-east-1",
    reporters: ["list"],
  },
});
