/**
 * =============================================================================
 * CHECKLY API HEALTH CHECKS — Synthetic monitoring
 * =============================================================================
 *
 * These checks run from 10 global locations every 5 minutes,
 * verifying that critical MuseStream endpoints are responsive.
 */

import { ApiCheck, AssertionBuilder } from "checkly/constructs";

const BASE_URL = "https://musestream.app";

// =============================================================================
// CHECK 1: Homepage availability
// =============================================================================

new ApiCheck("homepage-availability", {
  name: "Homepage — Availability",
  request: {
    method: "GET",
    url: `${BASE_URL}/`,
    assertions: [
      AssertionBuilder.statusCode().equals(200),
      AssertionBuilder.responseTime().lessThan(3000),
    ],
  },
  tags: ["critical", "frontend"],
  degradedResponseTime: 2000,
  maxResponseTime: 5000,
});

// =============================================================================
// CHECK 2: Tour generation API
// =============================================================================

new ApiCheck("tour-generation-api", {
  name: "Tour Generation API — Response Shape",
  request: {
    method: "POST",
    url: `${BASE_URL}/api/tour/generate`,
    headers: [
      { key: "Content-Type", value: "application/json" },
      { key: "X-Visitor-Id", value: "checkly-synthetic-monitor" },
    ],
    body: JSON.stringify({
      museumId: "the-met",
      preferences: { duration: 30, vibe: "highlights" },
    }),
    assertions: [
      // Should succeed or hit rate limit (429) — either means the API is alive
      AssertionBuilder.statusCode().isOneOf([200, 429, 402]),
      AssertionBuilder.responseTime().lessThan(30000),
    ],
  },
  tags: ["critical", "api"],
  degradedResponseTime: 15000,
  maxResponseTime: 30000,
});

// =============================================================================
// CHECK 3: Auth login page
// =============================================================================

new ApiCheck("auth-login-page", {
  name: "Auth — Login Page Loads",
  request: {
    method: "GET",
    url: `${BASE_URL}/auth/login`,
    followRedirects: true,
    assertions: [
      AssertionBuilder.statusCode().equals(200),
      AssertionBuilder.responseTime().lessThan(3000),
    ],
  },
  tags: ["critical", "auth"],
});

// =============================================================================
// CHECK 4: Museum discovery API
// =============================================================================

new ApiCheck("museum-discovery-api", {
  name: "Museum Discovery API",
  request: {
    method: "GET",
    url: `${BASE_URL}/api/museum/discover`,
    assertions: [
      AssertionBuilder.statusCode().equals(200),
      AssertionBuilder.responseTime().lessThan(5000),
    ],
  },
  tags: ["api", "discovery"],
  degradedResponseTime: 3000,
  maxResponseTime: 5000,
});

// =============================================================================
// CHECK 5: Stripe webhook endpoint (accepts POST)
// =============================================================================

new ApiCheck("stripe-webhook-endpoint", {
  name: "Stripe Webhook — Endpoint Alive",
  request: {
    method: "POST",
    url: `${BASE_URL}/api/webhooks/stripe`,
    headers: [
      { key: "Content-Type", value: "application/json" },
    ],
    body: JSON.stringify({}),
    assertions: [
      // Should return 400 (missing signature) — not 404 or 500
      AssertionBuilder.statusCode().equals(400),
      AssertionBuilder.responseTime().lessThan(2000),
    ],
  },
  tags: ["billing", "webhook"],
});

// =============================================================================
// CHECK 6: Billing API (requires auth — just check it doesn't 500)
// =============================================================================

new ApiCheck("billing-api-alive", {
  name: "Billing API — Endpoint Alive",
  request: {
    method: "GET",
    url: `${BASE_URL}/api/billing?view=status`,
    assertions: [
      // Should return 401 (no auth) — not 500
      AssertionBuilder.statusCode().equals(401),
      AssertionBuilder.responseTime().lessThan(2000),
    ],
  },
  tags: ["billing", "api"],
});

// =============================================================================
// CHECK 7: Quick Start page
// =============================================================================

new ApiCheck("quick-start-page", {
  name: "Quick Start — Page Loads",
  request: {
    method: "GET",
    url: `${BASE_URL}/quick`,
    followRedirects: true,
    assertions: [
      AssertionBuilder.statusCode().equals(200),
      AssertionBuilder.responseTime().lessThan(3000),
    ],
  },
  tags: ["frontend", "critical"],
});

// =============================================================================
// CHECK 8: Metrics endpoint (with auth)
// =============================================================================

new ApiCheck("metrics-endpoint", {
  name: "Prometheus Metrics — Endpoint Alive",
  request: {
    method: "GET",
    url: `${BASE_URL}/api/metrics`,
    headers: [
      { key: "Authorization", value: `Bearer {{METRICS_SECRET}}` },
    ],
    assertions: [
      AssertionBuilder.statusCode().isOneOf([200, 401]),
      AssertionBuilder.responseTime().lessThan(2000),
    ],
  },
  tags: ["infra", "monitoring"],
});
