/**
 * =============================================================================
 * PARTNER SDK TEST SUITE
 * =============================================================================
 *
 * Comprehensive tests for the white-label SDK/API package:
 *   • Tenant management & isolation
 *   • API key lifecycle
 *   • Usage metering & quota enforcement
 *   • Partner analytics dashboard
 *   • SDK endpoints & webhook delivery
 *
 * Run: npx tsx tests/partner-sdk.test.ts
 * =============================================================================
 */

import assert from "node:assert";

import {
  // Tenant
  createTenant,
  generateTenantId,
  resolveFeatures,
  hasFeature,
  getLimit,
  resolveRateLimits,
  resolveBranding,
  activateTenant,
  suspendTenant,
  reactivateTenant,
  changeTier,
  canAccessMuseum,
  isTenantOperational,
  validateTenantConfig,
  TIER_FEATURE_DEFAULTS,
  TIER_RATE_LIMIT_DEFAULTS,
  DEFAULT_BRANDING,
  // API Keys
  generateKeyId,
  generateSecret,
  hashSecret,
  verifySecret,
  ALL_SCOPES,
  SCOPE_PRESETS,
  hasScope,
  hasAllScopes,
  createApiKey,
  validateApiKey,
  rotateApiKey,
  revokeApiKey,
  checkRateLimit,
  // Metering
  QUOTA_DEFINITIONS,
  resolveQuota,
  getCurrentPeriod,
  createUsageRecord,
  incrementUsage,
  computeBillingSummary,
  getUsagePercent,
  getUsageStatus,
  getResourceAlerts,
  estimateMonthEndUsage,
  estimateOverageCost,
  // Analytics
  buildPartnerDashboard,
  formatDashboardReport,
  // Endpoints
  API_ENDPOINTS,
  handleSDKInit,
  createVisitorSession,
  recordSessionEvent,
  endVisitorSession,
  WEBHOOK_EVENTS,
  createWebhookSubscription,
  computeWebhookSignature,
  buildWebhookDelivery,
  simulateWebhookDelivery,
  getWebhooksForEvent,
  authenticateRequest,
  isApiError,
  generateEmbedSnippet,
} from "../src/lib/partner-sdk";

import type {
  Tenant,
  ApiKey,
  UsageRecord,
} from "../src/lib/partner-sdk";

import type { PartnerEvent } from "../src/lib/partner-sdk/partner-analytics";
import { describe, it, expect } from "vitest";

describe("Partner Sdk", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST INFRASTRUCTURE
// =============================================================================

let passed = 0;
let failed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (e: unknown) {
    failed++;
    const msg = e instanceof Error ? e.message : String(e);
    failures.push(`  FAIL: ${name}\n        ${msg}`);
  }
}

// =============================================================================
// FIXTURES
// =============================================================================

function makeMuseumTenant(overrides?: Partial<Parameters<typeof createTenant>[0]>): Tenant {
  return createTenant({
    name: "Metropolitan Museum",
    type: "museum",
    tier: "growth",
    contact: { email: "ops@metmuseum.org", name: "Alice", company: "The Met" },
    allowedMuseumIds: ["met_main", "met_cloisters"],
    branding: { primaryColor: "#8B0000" },
    ...overrides,
  });
}

function makeHotelTenant(): Tenant {
  return createTenant({
    name: "Grand Hotel Concierge",
    type: "hotel",
    tier: "explore",
    contact: { email: "concierge@grandhotel.com", name: "Bob", company: "Grand Hotel" },
  });
}

function makeEnterpriseTenant(): Tenant {
  return createTenant({
    name: "CityPass NYC",
    type: "city_pass",
    tier: "enterprise",
    contact: { email: "api@citypass.com", name: "Carol", company: "CityPass Inc." },
    branding: {
      primaryColor: "#1A1A1A",
      displayName: "CityPass Tours",
    },
  });
}

function activatedTenant(tenant: Tenant): Tenant {
  return activateTenant(tenant);
}

// =============================================================================
// 1. TENANT MANAGEMENT
// =============================================================================

console.log("\n── TENANT MANAGEMENT ──────────────────────────────────────\n");

test("generateTenantId produces valid IDs", () => {
  const id = generateTenantId("The Metropolitan Museum");
  assert(id.startsWith("tn_"), `Expected tn_ prefix, got ${id}`);
  assert(id.length > 10, "ID should be reasonably long");
  assert(!id.includes(" "), "ID should not contain spaces");
});

test("createTenant creates museum tenant with correct defaults", () => {
  const tenant = makeMuseumTenant();
  assert.equal(tenant.type, "museum");
  assert.equal(tenant.tier, "growth");
  assert.equal(tenant.status, "pending");
  assert.equal(tenant.allowedMuseumIds.length, 2);
  assert.equal(tenant.branding.primaryColor, "#8B0000");
  assert.equal(tenant.branding.poweredByText, "Powered by MuseStream");
});

test("createTenant creates enterprise tenant with white-label", () => {
  const tenant = makeEnterpriseTenant();
  assert.equal(tenant.branding.poweredByText, null);
  assert.equal(tenant.branding.displayName, "CityPass Tours");
});

test("3 tiers defined in TIER_FEATURE_DEFAULTS", () => {
  assert(TIER_FEATURE_DEFAULTS.explore);
  assert(TIER_FEATURE_DEFAULTS.growth);
  assert(TIER_FEATURE_DEFAULTS.enterprise);
});

test("resolveFeatures merges tier defaults with overrides", () => {
  const tenant = makeMuseumTenant({
    featureOverrides: { premiumVoices: false, maxApiKeys: 10 },
  });
  const features = resolveFeatures(tenant);
  assert.equal(features.premiumVoices, false); // overridden to false (was true for growth)
  assert.equal(features.maxApiKeys, 10); // overridden from 5
  assert.equal(features.analytics, true); // default for growth
});

test("hasFeature checks feature availability", () => {
  const explore = makeHotelTenant();
  assert.equal(hasFeature(explore, "analytics"), false);
  assert.equal(hasFeature(explore, "embedTours"), true);
  const growth = makeMuseumTenant();
  assert.equal(hasFeature(growth, "analytics"), true);
  assert.equal(hasFeature(growth, "whiteLabel"), false);
});

test("getLimit returns tier-based limits", () => {
  const explore = makeHotelTenant();
  assert.equal(getLimit(explore, "maxTours"), 3);
  assert.equal(getLimit(explore, "maxApiKeys"), 1);
  const enterprise = makeEnterpriseTenant();
  assert.equal(getLimit(enterprise, "maxTours"), -1); // unlimited
});

test("resolveRateLimits returns correct tier defaults", () => {
  const limits = resolveRateLimits(makeMuseumTenant());
  assert.equal(limits.requestsPerSecond, TIER_RATE_LIMIT_DEFAULTS.growth.requestsPerSecond);
});

test("resolveRateLimits applies overrides", () => {
  const tenant = makeMuseumTenant({
    rateLimitOverrides: { requestsPerSecond: 20 },
  });
  const limits = resolveRateLimits(tenant);
  assert.equal(limits.requestsPerSecond, 20);
  assert.equal(limits.requestsPerMinute, TIER_RATE_LIMIT_DEFAULTS.growth.requestsPerMinute);
});

test("resolveBranding merges tenant branding with embed overrides", () => {
  const tenant = makeMuseumTenant();
  const branding = resolveBranding(tenant, { accentColor: "#FF0000" });
  assert.equal(branding.primaryColor, "#8B0000"); // from tenant
  assert.equal(branding.accentColor, "#FF0000"); // from override
});

test("activateTenant transitions pending → active", () => {
  const tenant = makeMuseumTenant();
  const active = activateTenant(tenant);
  assert.equal(active.status, "active");
  assert(active.lastActiveAt !== null);
});

test("activateTenant rejects non-pending", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  assert.throws(() => activateTenant(tenant), /Cannot activate/);
});

test("suspendTenant transitions active → suspended", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const suspended = suspendTenant(tenant, "billing issue");
  assert.equal(suspended.status, "suspended");
  assert.equal(suspended.metadata.suspendReason, "billing issue");
});

test("reactivateTenant transitions suspended → active", () => {
  const tenant = suspendTenant(activatedTenant(makeMuseumTenant()), "test");
  const reactivated = reactivateTenant(tenant);
  assert.equal(reactivated.status, "active");
});

test("changeTier updates tier and branding", () => {
  const tenant = makeMuseumTenant();
  const enterprise = changeTier(tenant, "enterprise");
  assert.equal(enterprise.tier, "enterprise");
  assert.equal(enterprise.branding.poweredByText, null); // white-label
});

test("canAccessMuseum enforces isolation", () => {
  const tenant = makeMuseumTenant();
  assert.equal(canAccessMuseum(tenant, "met_main"), true);
  assert.equal(canAccessMuseum(tenant, "louvre"), false);
});

test("canAccessMuseum: empty list = no restriction", () => {
  const tenant = makeEnterpriseTenant();
  assert.equal(canAccessMuseum(tenant, "any_museum"), true);
});

test("isTenantOperational checks status", () => {
  const pending = makeMuseumTenant();
  assert.equal(isTenantOperational(pending), false);
  const active = activatedTenant(pending);
  assert.equal(isTenantOperational(active), true);
});

test("validateTenantConfig catches errors", () => {
  const tenant = makeMuseumTenant();
  tenant.name = "";
  tenant.contact.email = "bad";
  const errors = validateTenantConfig(tenant);
  assert(errors.length >= 2, `Expected ≥2 errors, got ${errors.length}`);
  assert(errors.some((e) => e.includes("name")));
  assert(errors.some((e) => e.includes("email")));
});

// =============================================================================
// 2. API KEYS
// =============================================================================

console.log("\n── API KEYS ───────────────────────────────────────────────\n");

test("generateKeyId has correct prefix", () => {
  const id = generateKeyId("live");
  assert(id.startsWith("msk_live_"), `Expected msk_live_ prefix, got ${id}`);
});

test("generateKeyId supports test environment", () => {
  const id = generateKeyId("test");
  assert(id.startsWith("msk_test_"));
});

test("generateSecret has correct prefix", () => {
  const secret = generateSecret();
  assert(secret.startsWith("mss_"), `Expected mss_ prefix, got ${secret}`);
  assert(secret.length > 40, "Secret should be long");
});

test("hashSecret and verifySecret round-trip", () => {
  const secret = generateSecret();
  const hash = hashSecret(secret);
  assert(verifySecret(secret, hash), "Should verify correct secret");
  assert(!verifySecret("wrong_secret", hash), "Should reject wrong secret");
});

test("ALL_SCOPES has 7 scopes", () => {
  assert.equal(ALL_SCOPES.length, 7);
});

test("SCOPE_PRESETS cover use cases", () => {
  assert(SCOPE_PRESETS.embed.length >= 2);
  assert(SCOPE_PRESETS.analytics.length >= 2);
  assert(SCOPE_PRESETS.admin.includes("admin:full"));
});

test("createApiKey creates key with correct structure", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key, plaintextSecret } = createApiKey({
    tenant,
    label: "Production embed",
    scopes: SCOPE_PRESETS.embed,
  });
  assert(key.keyId.startsWith("msk_live_"));
  assert.equal(key.tenantId, tenant.id);
  assert.equal(key.scopes.length, 2);
  assert.equal(key.status, "active");
  assert(plaintextSecret.startsWith("mss_"));
});

test("createApiKey with expiry", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key } = createApiKey({
    tenant,
    label: "Temporary",
    scopes: SCOPE_PRESETS.embed,
    expiresInDays: 30,
  });
  assert(key.expiresAt !== null);
  const diffMs = key.expiresAt!.getTime() - Date.now();
  assert(diffMs > 29 * 86_400_000 && diffMs < 31 * 86_400_000);
});

test("hasScope checks admin:full as wildcard", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key } = createApiKey({
    tenant,
    label: "Admin",
    scopes: ["admin:full"],
  });
  assert(hasScope(key, "tours:read"), "admin:full should grant all scopes");
  assert(hasScope(key, "analytics:read"));
});

test("hasAllScopes validates multiple scopes", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key } = createApiKey({
    tenant,
    label: "Embed only",
    scopes: ["tours:read", "tours:embed"],
  });
  assert(hasAllScopes(key, ["tours:read", "tours:embed"]));
  assert(!hasAllScopes(key, ["tours:read", "analytics:read"]));
});

test("validateApiKey succeeds for valid key", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key, plaintextSecret } = createApiKey({
    tenant,
    label: "Test",
    scopes: SCOPE_PRESETS.full,
  });
  const result = validateApiKey(key, plaintextSecret);
  assert(result.valid);
});

test("validateApiKey rejects wrong secret", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key } = createApiKey({
    tenant,
    label: "Test",
    scopes: SCOPE_PRESETS.full,
  });
  const result = validateApiKey(key, "wrong_secret");
  assert(!result.valid);
  assert.equal(result.errorCode, "invalid_key");
});

test("validateApiKey rejects revoked key", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key, plaintextSecret } = createApiKey({
    tenant,
    label: "Test",
    scopes: SCOPE_PRESETS.full,
  });
  const revoked = revokeApiKey(key, "abuse");
  const result = validateApiKey(revoked, plaintextSecret);
  assert(!result.valid);
  assert.equal(result.errorCode, "revoked");
});

test("validateApiKey checks origin restrictions", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key, plaintextSecret } = createApiKey({
    tenant,
    label: "Restricted",
    scopes: SCOPE_PRESETS.embed,
    allowedOrigins: ["https://metmuseum.org"],
  });
  const allowed = validateApiKey(key, plaintextSecret, {
    requestOrigin: "https://metmuseum.org",
  });
  assert(allowed.valid);
  const denied = validateApiKey(key, plaintextSecret, {
    requestOrigin: "https://evil.com",
  });
  assert(!denied.valid);
  assert.equal(denied.errorCode, "origin_denied");
});

test("rotateApiKey creates new key and marks old as rotated", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key: oldKey } = createApiKey({
    tenant,
    label: "Rotate me",
    scopes: SCOPE_PRESETS.full,
  });
  const result = rotateApiKey(oldKey, tenant);
  assert.equal(result.oldKey.status, "rotated");
  assert.equal(result.newKey.status, "active");
  assert.equal(result.newKey.rotatedFrom, oldKey.keyId);
  assert(result.plaintextSecret.startsWith("mss_"));
  assert(result.gracePeriodEndsAt.getTime() > Date.now());
});

test("rotateApiKey rejects inactive keys", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key } = createApiKey({
    tenant,
    label: "Already revoked",
    scopes: SCOPE_PRESETS.embed,
  });
  const revoked = revokeApiKey(key, "test");
  assert.throws(() => rotateApiKey(revoked, tenant), /Cannot rotate/);
});

test("checkRateLimit allows within limits", () => {
  const result = checkRateLimit(
    { currentSecond: 0, currentMinute: 5, currentHour: 100, currentDay: 500 },
    TIER_RATE_LIMIT_DEFAULTS.growth,
  );
  assert(result.allowed);
  assert.equal(result.limitHit, null);
  assert(result.remaining > 0);
});

test("checkRateLimit blocks when second limit exceeded", () => {
  const result = checkRateLimit(
    { currentSecond: 10, currentMinute: 5, currentHour: 100, currentDay: 500 },
    TIER_RATE_LIMIT_DEFAULTS.growth,
  );
  assert(!result.allowed);
  assert.equal(result.limitHit, "second");
  assert.equal(result.retryAfterSec, 1);
});

test("checkRateLimit blocks when day limit exceeded", () => {
  const result = checkRateLimit(
    { currentSecond: 0, currentMinute: 0, currentHour: 0, currentDay: 50_000 },
    TIER_RATE_LIMIT_DEFAULTS.growth,
  );
  assert(!result.allowed);
  assert.equal(result.limitHit, "day");
});

// =============================================================================
// 3. USAGE METERING
// =============================================================================

console.log("\n── USAGE METERING ─────────────────────────────────────────\n");

test("getCurrentPeriod returns ISO month", () => {
  const period = getCurrentPeriod();
  assert(period.match(/^\d{4}-\d{2}$/), `Expected YYYY-MM, got ${period}`);
});

test("resolveQuota returns correct tier quotas", () => {
  const explore = makeHotelTenant();
  assert.equal(resolveQuota(explore, "api_calls"), 1_000);
  assert.equal(resolveQuota(explore, "tour_serves"), 3);

  const enterprise = makeEnterpriseTenant();
  assert.equal(resolveQuota(enterprise, "api_calls"), -1); // unlimited
});

test("createUsageRecord initializes with zero count", () => {
  const tenant = makeMuseumTenant();
  const record = createUsageRecord(tenant, "api_calls", "2026-02");
  assert.equal(record.count, 0);
  assert.equal(record.overage, 0);
  assert.equal(record.tenantId, tenant.id);
  assert.equal(record.period, "2026-02");
});

test("incrementUsage increases count", () => {
  const tenant = makeMuseumTenant();
  const record = createUsageRecord(tenant, "api_calls", "2026-02");
  const result = incrementUsage(record, 100);
  assert(result.allowed);
  assert.equal(result.record.count, 100);
  assert.equal(result.record.overage, 0);
});

test("incrementUsage detects overage (soft limit)", () => {
  const tenant = makeMuseumTenant();
  let record = createUsageRecord(tenant, "api_calls", "2026-02");
  // Growth tier: 50,000 API calls
  record = { ...record, count: 49_990 };
  const result = incrementUsage(record, 20);
  assert(result.allowed, "Soft limit should allow overage");
  assert.equal(result.record.overage, 10);
  assert(result.quotaExceeded);
});

test("incrementUsage blocks on hard limit", () => {
  const tenant = makeMuseumTenant();
  let record = createUsageRecord(tenant, "storage_mb", "2026-02");
  // Set count to quota
  record = { ...record, count: record.quota, overage: 0 };
  const result = incrementUsage(record, 1);
  assert(!result.allowed, "Hard limit should block");
  assert(result.blockReason !== null);
});

test("incrementUsage triggers warning at 80% threshold", () => {
  const tenant = makeMuseumTenant();
  let record = createUsageRecord(tenant, "api_calls", "2026-02");
  // Growth tier: 50,000 API calls → 80% = 40,000
  record = { ...record, count: 39_999 };
  const result = incrementUsage(record, 1);
  assert(result.allowed);
  assert(result.warningTriggered, "Should trigger warning at 80%");
});

test("computeBillingSummary calculates totals", () => {
  const tenant = makeMuseumTenant();
  const records: UsageRecord[] = [
    { ...createUsageRecord(tenant, "api_calls", "2026-02"), count: 55_000, overage: 5_000 },
    { ...createUsageRecord(tenant, "tour_serves", "2026-02"), count: 30, overage: 5 },
  ];
  const summary = computeBillingSummary(
    tenant.id, "2026-02", records, 49_900, 5_000,
  );
  assert.equal(summary.platformFeeCents, 49_900);
  assert.equal(summary.revenueShareCents, 5_000);
  assert(summary.overageChargesCents > 0);
  assert.equal(summary.resourceBreakdown.length, 2);
});

test("getUsagePercent calculates correctly", () => {
  const tenant = makeMuseumTenant();
  const record = { ...createUsageRecord(tenant, "api_calls", "2026-02"), count: 25_000 };
  assert.equal(getUsagePercent(record), 50);
});

test("getUsageStatus returns ok for under-threshold", () => {
  const tenant = makeMuseumTenant();
  const record = { ...createUsageRecord(tenant, "api_calls", "2026-02"), count: 100 };
  assert.equal(getUsageStatus(record), "ok");
});

test("getUsageStatus returns warning at threshold", () => {
  const tenant = makeMuseumTenant();
  const record = { ...createUsageRecord(tenant, "api_calls", "2026-02"), count: 42_000 };
  assert.equal(getUsageStatus(record), "warning");
});

test("getUsageStatus returns blocked for hard limit exceeded", () => {
  const tenant = makeMuseumTenant();
  const record = {
    ...createUsageRecord(tenant, "storage_mb", "2026-02"),
    count: 6_000,
  };
  assert.equal(getUsageStatus(record), "blocked");
});

test("getResourceAlerts filters non-ok resources", () => {
  const tenant = makeMuseumTenant();
  const records = [
    { ...createUsageRecord(tenant, "api_calls", "2026-02"), count: 100 },
    { ...createUsageRecord(tenant, "storage_mb", "2026-02"), count: 6_000 }, // blocked
  ];
  const alerts = getResourceAlerts(records);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].resource, "storage_mb");
});

test("estimateMonthEndUsage projects correctly", () => {
  const tenant = makeMuseumTenant();
  const record = { ...createUsageRecord(tenant, "api_calls", "2026-02"), count: 10_000 };
  const projected = estimateMonthEndUsage(record, 10, 28);
  assert.equal(projected, 28_000); // 10k in 10 days → 28k in 28 days
});

test("estimateOverageCost projects charges", () => {
  const tenant = makeMuseumTenant();
  const record = { ...createUsageRecord(tenant, "api_calls", "2026-02"), count: 40_000 };
  // 40k in 14 days → ~80k in 28 → ~30k overage × $0.001 = $30
  const cost = estimateOverageCost(record, 14, 28);
  assert(cost > 0, `Expected overage cost > 0, got ${cost}`);
});

// =============================================================================
// 4. PARTNER ANALYTICS
// =============================================================================

console.log("\n── PARTNER ANALYTICS ──────────────────────────────────────\n");

function generateEvents(tenantId: string): PartnerEvent[] {
  const events: PartnerEvent[] = [];
  const base = "2026-02-01T";

  // 5 visitors, each does embed→start→stops→complete (or abandon)
  for (let i = 0; i < 5; i++) {
    const vid = `visitor_${i}`;
    const hour = String(10 + i).padStart(2, "0");

    events.push({
      tenantId, event: "embed.loaded", timestamp: `${base}${hour}:00:00.000Z`,
      visitorId: vid, museumId: "met_main", museumName: "The Met",
    });
    events.push({
      tenantId, event: "visitor.session_start", timestamp: `${base}${hour}:01:00.000Z`,
      visitorId: vid, museumId: "met_main",
    });
    events.push({
      tenantId, event: "tour.started", timestamp: `${base}${hour}:02:00.000Z`,
      visitorId: vid, museumId: "met_main", museumName: "The Met",
      tourId: `tour_${i % 2}`, tourName: i % 2 === 0 ? "Highlights Tour" : "Egyptian Wing",
    });

    // Stops
    for (let s = 0; s < (i < 3 ? 5 : 2); s++) {
      events.push({
        tenantId, event: "tour.stop_reached",
        timestamp: `${base}${hour}:${String(5 + s * 3).padStart(2, "0")}:00.000Z`,
        visitorId: vid, tourId: `tour_${i % 2}`,
      });
    }

    if (i < 3) {
      events.push({
        tenantId, event: "tour.completed",
        timestamp: `${base}${hour}:30:00.000Z`,
        visitorId: vid, tourId: `tour_${i % 2}`, tourName: i % 2 === 0 ? "Highlights Tour" : "Egyptian Wing",
        museumId: "met_main", museumName: "The Met",
      });
    } else {
      events.push({
        tenantId, event: "tour.abandoned",
        timestamp: `${base}${hour}:15:00.000Z`,
        visitorId: vid,
      });
    }

    events.push({
      tenantId, event: "visitor.session_end",
      timestamp: `${base}${hour}:35:00.000Z`,
      visitorId: vid, value: 1800 + i * 300, // duration in sec
    });

    events.push({
      tenantId, event: "visitor.rating",
      timestamp: `${base}${hour}:36:00.000Z`,
      visitorId: vid, tourId: `tour_${i % 2}`, value: 3.5 + i * 0.3,
    });
  }

  // 1 conversion
  events.push({
    tenantId, event: "conversion.paid",
    timestamp: `${base}12:00:00.000Z`,
    visitorId: "visitor_0", value: 499,
  });

  return events;
}

test("buildPartnerDashboard computes KPIs", () => {
  const tenant = makeMuseumTenant();
  const events = generateEvents(tenant.id);
  const dashboard = buildPartnerDashboard(
    tenant.id, events,
    { start: "2026-02-01T00:00:00.000Z", end: "2026-02-02T00:00:00.000Z" },
    "hour",
  );
  assert.equal(dashboard.kpis.totalTours, 5);
  assert.equal(dashboard.kpis.uniqueVisitors, 5);
  assert(dashboard.kpis.completionRate > 0);
  assert(dashboard.kpis.avgEngagement > 0);
  assert(dashboard.kpis.avgDurationSec > 0);
  assert.equal(dashboard.kpis.revenueCents, 499);
});

test("buildPartnerDashboard computes funnel", () => {
  const tenant = makeMuseumTenant();
  const events = generateEvents(tenant.id);
  const dashboard = buildPartnerDashboard(
    tenant.id, events,
    { start: "2026-02-01T00:00:00.000Z", end: "2026-02-02T00:00:00.000Z" },
    "hour",
  );
  assert.equal(dashboard.funnel.embedLoaded, 5);
  assert.equal(dashboard.funnel.tourStarted, 5);
  assert(dashboard.funnel.firstStopReached >= 3);
  assert.equal(dashboard.funnel.tourCompleted, 3);
  assert(dashboard.funnel.conversionRate > 0);
});

test("buildPartnerDashboard computes top museums", () => {
  const tenant = makeMuseumTenant();
  const events = generateEvents(tenant.id);
  const dashboard = buildPartnerDashboard(
    tenant.id, events,
    { start: "2026-02-01T00:00:00.000Z", end: "2026-02-02T00:00:00.000Z" },
    "hour",
  );
  assert(dashboard.topMuseums.length >= 1);
  assert.equal(dashboard.topMuseums[0].museumId, "met_main");
});

test("buildPartnerDashboard computes top tours", () => {
  const tenant = makeMuseumTenant();
  const events = generateEvents(tenant.id);
  const dashboard = buildPartnerDashboard(
    tenant.id, events,
    { start: "2026-02-01T00:00:00.000Z", end: "2026-02-02T00:00:00.000Z" },
    "hour",
  );
  assert(dashboard.topTours.length >= 1);
  assert(dashboard.topTours[0].completions > 0);
});

test("buildPartnerDashboard generates time series", () => {
  const tenant = makeMuseumTenant();
  const events = generateEvents(tenant.id);
  const dashboard = buildPartnerDashboard(
    tenant.id, events,
    { start: "2026-02-01T00:00:00.000Z", end: "2026-02-02T00:00:00.000Z" },
    "hour",
  );
  // 24 hours in one day
  assert.equal(dashboard.timeSeries.tours_served.length, 24);
  // Some hours should have non-zero values
  const nonZero = dashboard.timeSeries.tours_served.filter((p) => p.value > 0);
  assert(nonZero.length > 0, "Should have non-zero time series entries");
});

test("formatDashboardReport produces readable output", () => {
  const tenant = makeMuseumTenant();
  const events = generateEvents(tenant.id);
  const dashboard = buildPartnerDashboard(
    tenant.id, events,
    { start: "2026-02-01T00:00:00.000Z", end: "2026-02-02T00:00:00.000Z" },
    "hour",
  );
  const report = formatDashboardReport(dashboard);
  assert(report.includes("PARTNER DASHBOARD"));
  assert(report.includes("Tours served"));
  assert(report.includes("FUNNEL"));
  assert(report.includes("TOP MUSEUMS") || report.includes("TOP TOURS"));
});

test("buildPartnerDashboard filters by tenant", () => {
  const tenant = makeMuseumTenant();
  const otherEvents: PartnerEvent[] = [{
    tenantId: "tn_other", event: "tour.started",
    timestamp: "2026-02-01T10:00:00.000Z", visitorId: "v_other",
    museumId: "louvre",
  }];
  const events = [...generateEvents(tenant.id), ...otherEvents];
  const dashboard = buildPartnerDashboard(
    tenant.id, events,
    { start: "2026-02-01T00:00:00.000Z", end: "2026-02-02T00:00:00.000Z" },
    "hour",
  );
  // Should only count tenant's 5 tours, not the other tenant's
  assert.equal(dashboard.kpis.totalTours, 5);
});

// =============================================================================
// 5. SDK ENDPOINTS & WEBHOOKS
// =============================================================================

console.log("\n── SDK ENDPOINTS & WEBHOOKS ────────────────────────────────\n");

test("API_ENDPOINTS covers all major routes", () => {
  assert(API_ENDPOINTS.length >= 18, `Expected ≥18 endpoints, got ${API_ENDPOINTS.length}`);
  const paths = API_ENDPOINTS.map((e) => e.path);
  assert(paths.includes("/v1/sdk/init"));
  assert(paths.includes("/v1/tours"));
  assert(paths.includes("/v1/sessions"));
  assert(paths.includes("/v1/analytics/dashboard"));
  assert(paths.includes("/v1/webhooks"));
  assert(paths.includes("/v1/branding"));
});

test("handleSDKInit succeeds for active tenant", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const result = handleSDKInit(tenant, {}, [
    { id: "met_main", name: "The Met", tourCount: 10 },
    { id: "louvre", name: "Louvre", tourCount: 5 },
  ]);
  assert(result.success);
  // Only met_main should be accessible (tenant has allowedMuseumIds)
  assert.equal(result.availableMuseums.length, 1);
  assert.equal(result.availableMuseums[0].id, "met_main");
});

test("handleSDKInit fails for suspended tenant", () => {
  const tenant = suspendTenant(activatedTenant(makeMuseumTenant()), "billing");
  const result = handleSDKInit(tenant, {}, []);
  assert(!result.success);
  assert(result.error?.includes("suspended"));
});

test("createVisitorSession succeeds for valid request", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const session = createVisitorSession(tenant, "visitor_123", "met_main");
  assert(!isApiError(session));
  if (!isApiError(session)) {
    assert(session.sessionId.startsWith("sess_"));
    assert.equal(session.tenantId, tenant.id);
    assert.equal(session.museumId, "met_main");
  }
});

test("createVisitorSession rejects museum outside tenant scope", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const result = createVisitorSession(tenant, "visitor_123", "louvre");
  assert(isApiError(result));
  if (isApiError(result)) {
    assert.equal(result.error.code, "MUSEUM_ACCESS_DENIED");
  }
});

test("recordSessionEvent appends event", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const session = createVisitorSession(tenant, "v1", "met_main");
  assert(!isApiError(session));
  if (!isApiError(session)) {
    const updated = recordSessionEvent(session, {
      type: "tour.started",
      timestamp: new Date().toISOString(),
      data: { tourId: "tour_1" },
    });
    assert.equal(updated.events.length, 1);
  }
});

test("endVisitorSession sets endedAt", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const session = createVisitorSession(tenant, "v1", "met_main");
  assert(!isApiError(session));
  if (!isApiError(session)) {
    assert.equal(session.endedAt, null);
    const ended = endVisitorSession(session);
    assert(ended.endedAt !== null);
  }
});

test("WEBHOOK_EVENTS has 10 event types", () => {
  assert.equal(WEBHOOK_EVENTS.length, 10);
});

test("createWebhookSubscription creates valid config", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const webhook = createWebhookSubscription(
    tenant,
    "https://metmuseum.org/hooks",
    ["tour.started", "tour.completed"],
  );
  assert(webhook.id.startsWith("wh_"));
  assert(webhook.signingSecret.startsWith("whsec_"));
  assert.equal(webhook.events.length, 2);
  assert(webhook.active);
});

test("createWebhookSubscription rejects invalid events", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  assert.throws(
    () => createWebhookSubscription(tenant, "https://x.com", ["invalid.event" as any]),
    /Invalid webhook events/,
  );
});

test("computeWebhookSignature is deterministic", () => {
  const sig1 = computeWebhookSignature('{"test":1}', "secret123");
  const sig2 = computeWebhookSignature('{"test":1}', "secret123");
  assert.equal(sig1, sig2);
  assert(sig1.startsWith("sha256="));
});

test("computeWebhookSignature differs for different payloads", () => {
  const sig1 = computeWebhookSignature('{"test":1}', "secret123");
  const sig2 = computeWebhookSignature('{"test":2}', "secret123");
  assert.notEqual(sig1, sig2);
});

test("buildWebhookDelivery creates delivery record", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const webhook = createWebhookSubscription(tenant, "https://x.com", ["tour.started"]);
  const delivery = buildWebhookDelivery(webhook, tenant.id, "tour.started", { tourId: "t1" });
  assert(delivery.id.startsWith("whd_"));
  assert.equal(delivery.event, "tour.started");
  assert.equal(delivery.success, false);
  assert.equal(delivery.attempts, 0);
});

test("simulateWebhookDelivery: success", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const webhook = createWebhookSubscription(tenant, "https://x.com", ["tour.started"]);
  const delivery = buildWebhookDelivery(webhook, tenant.id, "tour.started", {});
  const result = simulateWebhookDelivery(delivery, 200);
  assert(result.success);
  assert.equal(result.statusCode, 200);
  assert.equal(result.attempts, 1);
  assert.equal(result.nextRetryAt, null);
});

test("simulateWebhookDelivery: failure with retry", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const webhook = createWebhookSubscription(tenant, "https://x.com", ["tour.started"]);
  const delivery = buildWebhookDelivery(webhook, tenant.id, "tour.started", {});
  const result = simulateWebhookDelivery(delivery, 500);
  assert(!result.success);
  assert.equal(result.statusCode, 500);
  assert.equal(result.attempts, 1);
  assert(result.nextRetryAt !== null, "Should schedule retry");
});

test("simulateWebhookDelivery: no retry after 5 attempts", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const webhook = createWebhookSubscription(tenant, "https://x.com", ["tour.started"]);
  let delivery = buildWebhookDelivery(webhook, tenant.id, "tour.started", {});
  delivery = { ...delivery, attempts: 4 }; // 4th attempt
  const result = simulateWebhookDelivery(delivery, 500); // 5th attempt
  assert.equal(result.attempts, 5);
  assert.equal(result.nextRetryAt, null, "Should stop retrying after 5 attempts");
});

test("getWebhooksForEvent filters by event type", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const wh1 = createWebhookSubscription(tenant, "https://x.com", ["tour.started"]);
  const wh2 = createWebhookSubscription(tenant, "https://y.com", ["tour.completed"]);
  const wh3 = { ...createWebhookSubscription(tenant, "https://z.com", ["tour.started"]), active: false };

  const matches = getWebhooksForEvent([wh1, wh2, wh3], "tour.started");
  assert.equal(matches.length, 1, "Should only match active webhooks with matching event");
  assert.equal(matches[0].url, "https://x.com");
});

test("authenticateRequest succeeds for valid credentials", () => {
  const tenant = activatedTenant(makeMuseumTenant());
  const { key, plaintextSecret } = createApiKey({
    tenant,
    label: "Auth test",
    scopes: SCOPE_PRESETS.embed,
  });
  const result = authenticateRequest(key.keyId, plaintextSecret, key, tenant);
  assert(!isApiError(result));
  if (!isApiError(result)) {
    assert.equal(result.tenant.id, tenant.id);
  }
});

test("authenticateRequest rejects inactive tenant", () => {
  const tenant = makeMuseumTenant(); // pending, not active
  const activeTenant = activatedTenant(makeMuseumTenant());
  const { key, plaintextSecret } = createApiKey({
    tenant: activeTenant,
    label: "Auth test",
    scopes: SCOPE_PRESETS.embed,
  });
  // Use the pending tenant for auth
  const result = authenticateRequest(key.keyId, plaintextSecret, key, tenant);
  assert(isApiError(result));
});

test("generateEmbedSnippet produces valid HTML", () => {
  const snippet = generateEmbedSnippet("tn_met_123", "msk_live_abc", "met_main");
  assert(snippet.includes("MuseStream.init"));
  assert(snippet.includes("tn_met_123"));
  assert(snippet.includes("msk_live_abc"));
  assert(snippet.includes("met_main"));
  assert(snippet.includes("sdk.musestream.app"));
});

test("generateEmbedSnippet with custom domain", () => {
  const snippet = generateEmbedSnippet("tn_met_123", "msk_live_abc", "met_main", {
    customDomain: "tours.metmuseum.org",
    mode: "compact",
    autoStart: true,
  });
  assert(snippet.includes("tours.metmuseum.org"));
  assert(snippet.includes('"compact"'));
  assert(snippet.includes("autoStart: true"));
});

// =============================================================================
// 6. INTEGRATION: FULL PARTNER LIFECYCLE
// =============================================================================

console.log("\n── INTEGRATION: FULL LIFECYCLE ─────────────────────────────\n");

test("Full lifecycle: create → activate → key → meter → analytics", () => {
  // 1. Create tenant
  const tenant = createTenant({
    name: "Hilton Concierge",
    type: "hotel",
    tier: "growth",
    contact: { email: "tech@hilton.com", name: "Dave", company: "Hilton Hotels" },
    allowedMuseumIds: ["met_main", "moma"],
    branding: { primaryColor: "#002244" },
  });
  assert.equal(tenant.status, "pending");

  // 2. Activate
  const active = activateTenant(tenant);
  assert.equal(active.status, "active");

  // 3. Create API key
  const { key, plaintextSecret } = createApiKey({
    tenant: active,
    label: "Hilton production",
    scopes: SCOPE_PRESETS.full,
    allowedOrigins: ["https://hilton.com", "https://app.hilton.com"],
  });

  // 4. Validate key
  const validation = validateApiKey(key, plaintextSecret, {
    requestOrigin: "https://hilton.com",
    requiredScopes: ["tours:read", "tours:embed"],
  });
  assert(validation.valid);

  // 5. Init SDK
  const initResult = handleSDKInit(active, {}, [
    { id: "met_main", name: "The Met", tourCount: 10 },
    { id: "moma", name: "MoMA", tourCount: 8 },
    { id: "louvre", name: "Louvre", tourCount: 15 },
  ]);
  assert(initResult.success);
  assert.equal(initResult.availableMuseums.length, 2); // Only met + moma

  // 6. Create visitor session
  const session = createVisitorSession(active, "guest_456", "met_main");
  assert(!isApiError(session));

  // 7. Track usage
  const apiRecord = createUsageRecord(active, "api_calls", "2026-02");
  const { record: updatedRecord } = incrementUsage(apiRecord, 500);
  assert.equal(updatedRecord.count, 500);

  // 8. Compute billing
  const summary = computeBillingSummary(
    active.id, "2026-02", [updatedRecord], 49_900, 2_000,
  );
  assert.equal(summary.platformFeeCents, 49_900);

  // 9. Build dashboard
  const events = generateEvents(active.id);
  const dashboard = buildPartnerDashboard(
    active.id, events,
    { start: "2026-02-01T00:00:00.000Z", end: "2026-02-02T00:00:00.000Z" },
    "day",
  );
  assert(dashboard.kpis.totalTours > 0);

  // 10. Rotate key
  const rotation = rotateApiKey(key, active);
  assert.equal(rotation.oldKey.status, "rotated");
  assert.equal(rotation.newKey.status, "active");
});

test("Full lifecycle: enterprise white-label with webhooks", () => {
  // Create enterprise tenant
  const tenant = activatedTenant(createTenant({
    name: "NYC CityPass",
    type: "city_pass",
    tier: "enterprise",
    contact: { email: "api@citypass.com", name: "Eve", company: "CityPass" },
    branding: {
      primaryColor: "#1A1A1A",
      displayName: "CityPass Audio Tours",
      customDomain: "tours.citypass.com",
    },
  }));

  // White-label should be enabled
  assert(hasFeature(tenant, "whiteLabel"));
  assert.equal(tenant.branding.poweredByText, null);
  assert.equal(tenant.branding.customDomain, "tours.citypass.com");

  // Create webhook
  const webhook = createWebhookSubscription(
    tenant,
    "https://api.citypass.com/webhooks",
    ["tour.started", "tour.completed", "usage.quota_warning"],
  );

  // Deliver webhook
  const delivery = buildWebhookDelivery(
    webhook, tenant.id, "tour.started",
    { tourId: "tour_abc", museumId: "met_main" },
  );
  const delivered = simulateWebhookDelivery(delivery, 200);
  assert(delivered.success);

  // Generate embed snippet with custom domain
  const snippet = generateEmbedSnippet(
    tenant.id, "msk_live_xxx", "met_main",
    { customDomain: "tours.citypass.com", mode: "full" },
  );
  assert(snippet.includes("tours.citypass.com"));
  assert(!snippet.includes("sdk.musestream.app"));

  // Unlimited quotas for enterprise
  assert.equal(resolveQuota(tenant, "api_calls"), -1);
  assert.equal(resolveQuota(tenant, "tour_serves"), -1);
});

// =============================================================================
// REPORT
// =============================================================================

console.log("\n══════════════════════════════════════════════════════════");
console.log(`  PARTNER SDK TESTS: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log("══════════════════════════════════════════════════════════");

if (failures.length > 0) {
  console.log("\nFailures:\n");
  for (const f of failures) console.log(f);
}



    expect(failed).toBe(0);
  });
});
