/**
 * =============================================================================
 * UNIFIED RATE LIMITER — Comprehensive test harness
 * =============================================================================
 *
 * Tests for:
 *   1. Memory store CRUD (sliding window, token bucket, abuse tracking)
 *   2. Policy tier resolution + multipliers
 *   3. Escalation mechanics for repeat offenders
 *   4. Backward-compatible API (checkRateLimit, isRateLimited, commit)
 *   5. Async API (checkRateLimitAsync, commitRateLimitTicketAsync)
 *   6. TTS character budget
 *   7. 429 response format (headers, warm messages, context)
 *   8. Abuse telemetry (violations, top offenders)
 *   9. Pre-configured limiters (all exports)
 *   10. Route file integration (all consumers import correctly)
 *
 * Run: npx vitest run tests/rate-limit.test.ts
 *
 * =============================================================================
 */

import { readFileSync } from "fs";
import { join } from "path";
import { describe, it, expect } from "vitest";

describe("Rate Limit", () => {
  it("passes all assertions", async () => {

// =============================================================================
// MINI TEST FRAMEWORK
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
// MOCK REQUEST
// =============================================================================

function createMockRequest(options: {
  ip?: string;
  userId?: string;
  role?: string;
  subscriptionTier?: string;
} = {}): any {
  const headers = new Map<string, string>();
  if (options.ip) headers.set("x-forwarded-for", options.ip);
  if (options.userId) headers.set("x-user-id", options.userId);
  if (options.role) headers.set("x-user-role", options.role);
  if (options.subscriptionTier) headers.set("x-subscription-tier", options.subscriptionTier);

  return {
    headers: {
      get: (name: string) => headers.get(name) || null,
    },
  };
}

// =============================================================================
// MAIN
// =============================================================================

  console.log("╔══════════════════════════════════════════════════════════╗");
  console.log("║   UNIFIED RATE LIMITER — Test Harness                  ║");
  console.log("╚══════════════════════════════════════════════════════════╝");

  const PROJECT_ROOT = join(__dirname, "..");

  // Import all exports
  const mod = await import("../src/lib/rate-limit");

  // Reset store state for clean tests
  mod.resetRateLimitStore();

  // =========================================================================
  // PHASE 1: MEMORY STORE — SLIDING WINDOW
  // =========================================================================

  section("Phase 1: Memory Store — Sliding Window");

  const memStore = mod.createMemoryStore();

  // Empty window should have count 0
  const count0 = await memStore.slidingWindowCount("test:sw", 60_000, Date.now());
  assert(count0 === 0, `Empty sliding window count is 0 (got: ${count0})`);

  // Add entries
  const now = Date.now();
  await memStore.slidingWindowAdd("test:sw", now - 30_000, 60_000);
  await memStore.slidingWindowAdd("test:sw", now - 10_000, 60_000);
  await memStore.slidingWindowAdd("test:sw", now - 5_000, 60_000);

  const count3 = await memStore.slidingWindowCount("test:sw", 60_000, now);
  assert(count3 === 3, `Sliding window has 3 entries (got: ${count3})`);

  // Expired entries should be pruned
  await memStore.slidingWindowAdd("test:sw2", now - 120_000, 60_000); // 2 min ago
  const countExpired = await memStore.slidingWindowCount("test:sw2", 60_000, now);
  assert(countExpired === 0, `Expired entry is pruned (got: ${countExpired})`);

  // =========================================================================
  // PHASE 2: MEMORY STORE — TOKEN BUCKET
  // =========================================================================

  section("Phase 2: Memory Store — Token Bucket");

  // New bucket should be full
  const tb0 = await memStore.tokenBucketCheck("test:tb", 10, 1, now);
  assert(tb0.allowed === true, "New bucket is allowed");
  assert(tb0.tokens === 10, `New bucket has 10 tokens (got: ${tb0.tokens})`);

  // Consume tokens
  for (let i = 0; i < 10; i++) {
    await memStore.tokenBucketConsume("test:tb", 10, 1, now);
  }

  const tbEmpty = await memStore.tokenBucketCheck("test:tb", 10, 1, now);
  assert(tbEmpty.allowed === false, "Empty bucket is denied");
  assert(tbEmpty.tokens === 0, `Empty bucket has 0 tokens (got: ${tbEmpty.tokens})`);

  // After some time, tokens should refill
  const tbRefill = await memStore.tokenBucketCheck("test:tb", 10, 1, now + 5000);
  assert(tbRefill.allowed === true, "Bucket refills after 5 seconds");
  assert(tbRefill.tokens >= 4, `Bucket has ~5 tokens after 5s (got: ${tbRefill.tokens})`);

  // =========================================================================
  // PHASE 3: MEMORY STORE — ABUSE TRACKING
  // =========================================================================

  section("Phase 3: Memory Store — Abuse Tracking");

  // No abuse entry initially
  const noAbuse = await memStore.getAbuseEntry("test-offender");
  assert(noAbuse === null, "No abuse entry initially");

  // Record violations
  for (let i = 0; i < 6; i++) {
    await memStore.recordViolation("test-offender", "test", "visitor", "1.2.3.4", undefined, 10, 10);
  }

  const abuseEntry = await memStore.getAbuseEntry("test-offender");
  assert(abuseEntry !== null, "Abuse entry exists after violations");
  assert(abuseEntry!.hitCount === 6, `Hit count is 6 (got: ${abuseEntry!.hitCount})`);
  assert(abuseEntry!.escalation === 1, `Escalation is 1 after 6 hits (got: ${abuseEntry!.escalation})`);

  // Escalate to level 2
  for (let i = 0; i < 10; i++) {
    await memStore.recordViolation("test-offender", "test", "visitor", "1.2.3.4", undefined, 10, 10);
  }

  const abuse2 = await memStore.getAbuseEntry("test-offender");
  assert(abuse2!.escalation === 2, `Escalation is 2 after 16 hits (got: ${abuse2!.escalation})`);

  // Top offenders
  const offenders = await memStore.getTopOffenders(5);
  assert(offenders.length >= 1, `Has at least 1 offender (got: ${offenders.length})`);
  assert(offenders[0].identifier === "test-offender", "Top offender is correct");

  // Recent violations
  const violations = await memStore.getRecentViolations(10);
  assert(violations.length > 0, `Has recent violations (got: ${violations.length})`);
  assert(violations[0].prefix === "test", `Violation prefix is "test" (got: ${violations[0].prefix})`);

  // =========================================================================
  // PHASE 4: POLICY TIER RESOLUTION
  // =========================================================================

  section("Phase 4: Policy Tier Resolution");

  // Anonymous (no IP)
  const anonTier = mod.resolvePolicyTier({ ip: "anonymous" });
  assert(anonTier === "anonymous", `Anonymous IP → anonymous tier (got: ${anonTier})`);

  // Visitor (IP, no user)
  const visitorTier = mod.resolvePolicyTier({ ip: "1.2.3.4" });
  assert(visitorTier === "visitor", `IP-only → visitor tier (got: ${visitorTier})`);

  // Authenticated (has userId)
  const authTier = mod.resolvePolicyTier({ ip: "1.2.3.4", userId: "user-1" });
  assert(authTier === "authenticated", `Logged in → authenticated tier (got: ${authTier})`);

  // Premium subscriber
  const premTier = mod.resolvePolicyTier({ ip: "1.2.3.4", userId: "user-2", subscriptionTier: "premium" });
  assert(premTier === "premium", `Premium sub → premium tier (got: ${premTier})`);

  // Admin
  const adminTier = mod.resolvePolicyTier({ ip: "1.2.3.4", userId: "admin-1", role: "super_admin" });
  assert(adminTier === "admin", `Super admin → admin tier (got: ${adminTier})`);

  const museumAdminTier = mod.resolvePolicyTier({ ip: "1.2.3.4", userId: "admin-2", role: "museum_admin" });
  assert(museumAdminTier === "admin", `Museum admin → admin tier (got: ${museumAdminTier})`);

  // =========================================================================
  // PHASE 5: EFFECTIVE LIMITS
  // =========================================================================

  section("Phase 5: Effective Limits with Tier Multipliers");

  const testConfig: mod.RateLimitConfig = { maxRequests: 100, windowMs: 60_000 };

  const anonLimit = mod.getEffectiveLimit(testConfig, "anonymous");
  assert(anonLimit === 50, `Anonymous: 100 * 0.5 = 50 (got: ${anonLimit})`);

  const visitorLimit = mod.getEffectiveLimit(testConfig, "visitor");
  assert(visitorLimit === 100, `Visitor: 100 * 1.0 = 100 (got: ${visitorLimit})`);

  const authLimit = mod.getEffectiveLimit(testConfig, "authenticated");
  assert(authLimit === 150, `Authenticated: 100 * 1.5 = 150 (got: ${authLimit})`);

  const premLimit = mod.getEffectiveLimit(testConfig, "premium");
  assert(premLimit === 300, `Premium: 100 * 3.0 = 300 (got: ${premLimit})`);

  const adminLimit = mod.getEffectiveLimit(testConfig, "admin");
  assert(adminLimit === 1000, `Admin: 100 * 10.0 = 1000 (got: ${adminLimit})`);

  // =========================================================================
  // PHASE 6: BACKWARD-COMPATIBLE API — checkRateLimit
  // =========================================================================

  section("Phase 6: Backward-Compatible API");

  // Reset store for clean test
  mod.resetRateLimitStore();
  const freshStore = mod.createMemoryStore();
  mod.setRateLimitStore(freshStore);

  const req1 = createMockRequest({ ip: "10.0.0.1" });

  // First request should pass
  const result1 = mod.checkRateLimit(req1, { maxRequests: 3, windowMs: 60_000, prefix: "test-compat" });
  assert(!mod.isRateLimited(result1), "First request passes");
  assert("key" in result1, "Result has key (is a ticket)");
  assert("timestamp" in result1, "Result has timestamp");
  assert("committed" in result1, "Result has committed flag");

  // Commit the ticket
  mod.commitRateLimitTicket(result1 as mod.RateLimitTicket);
  assert((result1 as mod.RateLimitTicket).committed === true, "Ticket is committed");

  // Idempotent commit
  mod.commitRateLimitTicket(result1 as mod.RateLimitTicket);
  assert((result1 as mod.RateLimitTicket).committed === true, "Double commit is idempotent");

  // =========================================================================
  // PHASE 7: ASYNC API — checkRateLimitAsync
  // =========================================================================

  section("Phase 7: Async API");

  mod.resetRateLimitStore();
  const asyncStore = mod.createMemoryStore();
  mod.setRateLimitStore(asyncStore);

  const reqAsync = createMockRequest({ ip: "10.0.0.2" });
  const asyncConfig: mod.RateLimitConfig = { maxRequests: 2, windowMs: 60_000, prefix: "test-async" };

  // First request
  const asyncResult1 = await mod.checkRateLimitAsync(reqAsync, asyncConfig);
  assert(!mod.isRateLimited(asyncResult1), "Async: first request passes");

  // Commit
  await mod.commitRateLimitTicketAsync(asyncResult1 as mod.RateLimitTicket, 60_000);
  assert((asyncResult1 as mod.RateLimitTicket).committed === true, "Async: ticket committed");

  // Second request
  const asyncResult2 = await mod.checkRateLimitAsync(reqAsync, asyncConfig);
  assert(!mod.isRateLimited(asyncResult2), "Async: second request passes");
  await mod.commitRateLimitTicketAsync(asyncResult2 as mod.RateLimitTicket, 60_000);

  // Third request should be rate limited
  const asyncResult3 = await mod.checkRateLimitAsync(reqAsync, asyncConfig);
  assert(mod.isRateLimited(asyncResult3), "Async: third request is rate limited");

  // =========================================================================
  // PHASE 8: 429 RESPONSE FORMAT
  // =========================================================================

  section("Phase 8: 429 Response Format");

  // The asyncResult3 above should be a proper 429 response
  const resp429 = asyncResult3 as any;
  assert(resp429.status === 429, `429 status code (got: ${resp429.status})`);

  // Check headers
  const headers = resp429.headers;
  assert(headers.get("Retry-After") !== null, "Has Retry-After header");
  assert(headers.get("X-RateLimit-Limit") !== null, "Has X-RateLimit-Limit header");
  assert(headers.get("X-RateLimit-Remaining") === "0", "X-RateLimit-Remaining is 0");
  assert(headers.get("X-RateLimit-Reset") !== null, "Has X-RateLimit-Reset header");
  assert(headers.get("X-RateLimit-Policy") !== null, "Has X-RateLimit-Policy header");

  // Check body
  const body = await resp429.json();
  assert(body.success === false, "Body has success: false");
  assert(typeof body.error === "string", "Body has error message string");
  assert(typeof body.retryAfterSec === "number", "Body has retryAfterSec number");
  assert(body.rateLimitContext === "test-async", `Body has context (got: ${body.rateLimitContext})`);

  // =========================================================================
  // PHASE 9: WARM MESSAGES
  // =========================================================================

  section("Phase 9: Warm 429 Messages");

  // Test that each prefix produces context-specific messages
  const warmPrefixes = ["tour-gen", "tts", "qa", "scan", "ingest"];
  for (const prefix of warmPrefixes) {
    const warmStore = mod.createMemoryStore();
    mod.setRateLimitStore(warmStore);

    const req = createMockRequest({ ip: `warm-${prefix}` });
    const config: mod.RateLimitConfig = { maxRequests: 1, windowMs: 60_000, prefix };

    // Pre-fill the window so the next request is over the limit
    const windowKey = `rl:${prefix}:warm-${prefix}:sw`;
    await warmStore.slidingWindowAdd(windowKey, Date.now(), 60_000);

    const result = await mod.checkRateLimitAsync(req, config);
    assert(mod.isRateLimited(result), `${prefix}: rate limited after filling window`);

    if (mod.isRateLimited(result)) {
      const warmBody = await (result as any).json();
      assert(warmBody.error.length > 20, `${prefix}: warm message is descriptive (${warmBody.error.length} chars)`);
      assert(warmBody.rateLimitContext === prefix, `${prefix}: context is correct`);
    }
  }

  // =========================================================================
  // PHASE 10: TTS CHARACTER BUDGET
  // =========================================================================

  section("Phase 10: TTS Character Budget");

  const budgetReq = createMockRequest({ ip: "budget-test" });

  // Small request should pass
  const budgetResult1 = mod.checkTTSCharBudget(budgetReq, 1000);
  assert(budgetResult1 === null, "Small TTS request passes budget check");

  // Giant request should fail
  const budgetResult2 = mod.checkTTSCharBudget(budgetReq, 600_000);
  assert(budgetResult2 !== null, "Giant TTS request fails budget check");
  assert(budgetResult2!.status === 429, "Budget failure returns 429");

  const budgetBody = await budgetResult2!.json();
  assert(budgetBody.rateLimitContext === "tts-budget", "Budget failure has tts-budget context");

  // =========================================================================
  // PHASE 11: PRE-CONFIGURED LIMITERS
  // =========================================================================

  section("Phase 11: Pre-Configured Limiters");

  // Verify all configs are exported and have valid values
  const configs = [
    { name: "RATE_LIMIT_TOUR_GENERATE", config: mod.RATE_LIMIT_TOUR_GENERATE },
    { name: "RATE_LIMIT_TTS", config: mod.RATE_LIMIT_TTS },
    { name: "RATE_LIMIT_QA", config: mod.RATE_LIMIT_QA },
    { name: "RATE_LIMIT_INGEST", config: mod.RATE_LIMIT_INGEST },
    { name: "RATE_LIMIT_SCAN", config: mod.RATE_LIMIT_SCAN },
    { name: "RATE_LIMIT_GENERAL", config: mod.RATE_LIMIT_GENERAL },
    { name: "RATE_LIMIT_AUTH", config: mod.RATE_LIMIT_AUTH },
    { name: "RATE_LIMIT_MODERATION", config: mod.RATE_LIMIT_MODERATION },
  ];

  for (const { name, config } of configs) {
    assert(config.maxRequests > 0, `${name} has positive maxRequests`);
    assert(config.windowMs > 0, `${name} has positive windowMs`);
    assert(typeof config.prefix === "string" && config.prefix.length > 0, `${name} has a prefix`);
  }

  // New configs exist
  assert(mod.RATE_LIMIT_AUTH !== undefined, "RATE_LIMIT_AUTH is exported");
  assert(mod.RATE_LIMIT_MODERATION !== undefined, "RATE_LIMIT_MODERATION is exported");

  // =========================================================================
  // PHASE 12: ABUSE TELEMETRY API
  // =========================================================================

  section("Phase 12: Abuse Telemetry API");

  mod.resetRateLimitStore();
  const telemetryStore = mod.createMemoryStore();
  mod.setRateLimitStore(telemetryStore);

  // Generate some violations
  await telemetryStore.recordViolation("offender-a", "tts", "visitor", "5.5.5.5", undefined, 60, 60);
  await telemetryStore.recordViolation("offender-a", "tts", "visitor", "5.5.5.5", undefined, 60, 60);
  await telemetryStore.recordViolation("offender-b", "qa", "authenticated", "6.6.6.6", "user-1", 30, 30);

  const telemetry = await mod.getAbuseTelemetry();
  assert(telemetry.recentViolations.length >= 3, `Has recent violations (got: ${telemetry.recentViolations.length})`);
  assert(telemetry.topOffenders.length >= 2, `Has top offenders (got: ${telemetry.topOffenders.length})`);
  assert(telemetry.stats.totalViolations >= 3, "Stats total violations >= 3");
  assert(telemetry.stats.uniqueOffenders >= 2, "Stats unique offenders >= 2");

  // Check individual abuse entry
  const entryA = await mod.getAbuseEntry("offender-a");
  assert(entryA !== null, "Can retrieve abuse entry by identifier");
  assert(entryA!.hitCount === 2, `offender-a has 2 hits (got: ${entryA!.hitCount})`);

  // =========================================================================
  // PHASE 13: STORE SELECTION
  // =========================================================================

  section("Phase 13: Store Selection");

  mod.resetRateLimitStore();

  // Without REDIS_URL, should use memory store
  const defaultStore = mod.getRateLimitStore();
  assert(defaultStore !== null, "Default store is created");

  // setRateLimitStore override
  const customStore = mod.createMemoryStore();
  mod.setRateLimitStore(customStore);
  const currentStore = mod.getRateLimitStore();
  assert(currentStore === customStore, "Custom store is set");

  // Reset clears store
  mod.resetRateLimitStore();

  // =========================================================================
  // PHASE 14: ROUTE FILE INTEGRATION
  // =========================================================================

  section("Phase 14: Route File Integration");

  // Verify all existing consumers still import correctly (static analysis)
  const consumerFiles = [
    "src/app/api/scan/route.ts",
    "src/app/api/tour/generate/route.ts",
    "src/app/api/voice/tts/route.ts",
    "src/app/api/qa/route.ts",
    "src/app/api/behavior/route.ts",
    "src/app/api/session/route.ts",
    "src/app/api/tour-engine/heartbeat/route.ts",
    "src/app/api/tour-engine/generate/route.ts",
    "src/app/api/voice/preview/route.ts",
    "src/app/api/voice/sample/route.ts",
    "src/app/api/museum/ingest/route.ts",
  ];

  for (const file of consumerFiles) {
    const source = readFileSync(join(PROJECT_ROOT, file), "utf-8");

    // Every consumer should import from @/lib/rate-limit
    assert(
      source.includes("@/lib/rate-limit"),
      `${file} imports from @/lib/rate-limit`,
    );

    // Every consumer should use the standard pattern
    assert(
      source.includes("checkRateLimit") || source.includes("checkRateLimitAsync"),
      `${file} uses checkRateLimit`,
    );

    assert(
      source.includes("isRateLimited"),
      `${file} uses isRateLimited`,
    );

    assert(
      source.includes("commitRateLimitTicket"),
      `${file} uses commitRateLimitTicket`,
    );
  }

  // =========================================================================
  // PHASE 15: BACKWARD COMPATIBILITY — EXISTING EXPORTS
  // =========================================================================

  section("Phase 15: Backward Compatibility");

  // All previously exported symbols must still exist
  assert(typeof mod.checkRateLimit === "function", "checkRateLimit is exported");
  assert(typeof mod.isRateLimited === "function", "isRateLimited is exported");
  assert(typeof mod.commitRateLimitTicket === "function", "commitRateLimitTicket is exported");
  assert(typeof mod.checkTTSCharBudget === "function", "checkTTSCharBudget is exported");

  // RateLimitTicket interface: verify shape by checking a ticket
  mod.resetRateLimitStore();
  mod.setRateLimitStore(mod.createMemoryStore());

  const compatReq = createMockRequest({ ip: "compat-test" });
  const compatResult = mod.checkRateLimit(compatReq, mod.RATE_LIMIT_GENERAL);
  if (!mod.isRateLimited(compatResult)) {
    const ticket = compatResult as mod.RateLimitTicket;
    assert(typeof ticket.key === "string", "Ticket.key is string");
    assert(typeof ticket.timestamp === "number", "Ticket.timestamp is number");
    assert(ticket.committed === false, "Ticket.committed starts false");
  } else {
    assert(false, "First request with RATE_LIMIT_GENERAL should not be limited");
  }

  // New exports
  assert(typeof mod.checkRateLimitAsync === "function", "checkRateLimitAsync is exported");
  assert(typeof mod.commitRateLimitTicketAsync === "function", "commitRateLimitTicketAsync is exported");
  assert(typeof mod.resolvePolicyTier === "function", "resolvePolicyTier is exported");
  assert(typeof mod.getEffectiveLimit === "function", "getEffectiveLimit is exported");
  assert(typeof mod.getAbuseTelemetry === "function", "getAbuseTelemetry is exported");
  assert(typeof mod.getAbuseEntry === "function", "getAbuseEntry is exported");
  assert(typeof mod.createMemoryStore === "function", "createMemoryStore is exported");
  assert(typeof mod.createRedisStore === "function", "createRedisStore is exported");
  assert(typeof mod.getRateLimitStore === "function", "getRateLimitStore is exported");
  assert(typeof mod.setRateLimitStore === "function", "setRateLimitStore is exported");
  assert(typeof mod.resetRateLimitStore === "function", "resetRateLimitStore is exported");

  // =========================================================================
  // PHASE 16: RATE-LIMIT-BANNER COMPAT
  // =========================================================================

  section("Phase 16: Rate Limit Banner Compatibility");

  // The RateLimitBanner component expects { retryAfterSec, rateLimitContext } in the 429 body
  // Verify our 429 responses include these fields
  const bannerStore = mod.createMemoryStore();
  mod.resetRateLimitStore();
  mod.setRateLimitStore(bannerStore);

  const bannerReq = createMockRequest({ ip: "banner-test" });
  const bannerConfig: mod.RateLimitConfig = { maxRequests: 1, windowMs: 60_000, prefix: "tts" };

  // Pre-fill window
  const bannerKey = "rl:tts:banner-test:sw";
  await bannerStore.slidingWindowAdd(bannerKey, Date.now(), 60_000);

  const bannerResult = await mod.checkRateLimitAsync(bannerReq, bannerConfig);
  assert(mod.isRateLimited(bannerResult), "Banner test: rate limited");

  if (mod.isRateLimited(bannerResult)) {
    const bannerBody = await (bannerResult as any).json();
    assert("retryAfterSec" in bannerBody, "429 body has retryAfterSec (banner compat)");
    assert("rateLimitContext" in bannerBody, "429 body has rateLimitContext (banner compat)");
    assert(typeof bannerBody.retryAfterSec === "number", "retryAfterSec is a number");
    assert(bannerBody.rateLimitContext === "tts", `rateLimitContext is "tts" (got: ${bannerBody.rateLimitContext})`);
  }

  // =========================================================================
  // PHASE 17: SAFE-FETCH ERROR COMPAT
  // =========================================================================

  section("Phase 17: Safe-Fetch Error Compatibility");

  // The client-side use-tour hook reads retryAfterSec from the error response.
  // Verify our 429 body uses the same field names the clients expect.
  const hookSource = readFileSync(join(PROJECT_ROOT, "src/hooks/use-tour.ts"), "utf-8");
  assert(
    hookSource.includes("retryAfterSec"),
    "use-tour.ts reads retryAfterSec from errors",
  );
  assert(
    hookSource.includes("rateLimitInfo"),
    "use-tour.ts exposes rateLimitInfo to UI",
  );

  // Verify field names via a fresh 429 response
  const fetchCompatStore = mod.createMemoryStore();
  mod.resetRateLimitStore();
  mod.setRateLimitStore(fetchCompatStore);

  const fetchReq = createMockRequest({ ip: "fetch-compat" });
  const fetchKey = "rl:general:fetch-compat:sw";
  await fetchCompatStore.slidingWindowAdd(fetchKey, Date.now(), 60_000);

  const fetchResult = await mod.checkRateLimitAsync(fetchReq, { maxRequests: 1, windowMs: 60_000, prefix: "general" });
  if (mod.isRateLimited(fetchResult)) {
    const fetchBody = await (fetchResult as any).json();
    assert(fetchBody.success === false, "429 body has success: false");
    assert(typeof fetchBody.error === "string", "429 body has error string");
    assert(typeof fetchBody.retryAfterSec === "number", "429 body has retryAfterSec");
    assert(typeof fetchBody.rateLimitContext === "string", "429 body has rateLimitContext");
  } else {
    assert(false, "fetch-compat test should be rate limited");
  }

  // =========================================================================
  // PHASE 18: ESCALATION ARITHMETIC
  // =========================================================================

  section("Phase 18: Escalation Arithmetic");

  // Test via the async API with a fresh store
  mod.resetRateLimitStore();
  const escStore = mod.createMemoryStore();
  mod.setRateLimitStore(escStore);

  // Simulate 6 violations to reach escalation level 1
  for (let i = 0; i < 6; i++) {
    await escStore.recordViolation("esc-test", "qa", "visitor", "7.7.7.7", undefined, 30, 30);
  }

  const escEntry1 = await escStore.getAbuseEntry("esc-test");
  assert(escEntry1!.escalation === 1, `6 violations → escalation 1 (got: ${escEntry1!.escalation})`);

  // Simulate 10 more violations to reach escalation level 2
  for (let i = 0; i < 10; i++) {
    await escStore.recordViolation("esc-test", "qa", "visitor", "7.7.7.7", undefined, 30, 30);
  }

  const escEntry2 = await escStore.getAbuseEntry("esc-test");
  assert(escEntry2!.escalation === 2, `16 violations → escalation 2 (got: ${escEntry2!.escalation})`);

  // Simulate 34 more violations to reach escalation level 3
  for (let i = 0; i < 34; i++) {
    await escStore.recordViolation("esc-test", "qa", "visitor", "7.7.7.7", undefined, 30, 30);
  }

  const escEntry3 = await escStore.getAbuseEntry("esc-test");
  assert(escEntry3!.escalation === 3, `50 violations → escalation 3 (got: ${escEntry3!.escalation})`);

  // =========================================================================
  // PHASE 19: REDIS STORE FACTORY
  // =========================================================================

  section("Phase 19: Redis Store Factory");

  // Verify createRedisStore returns a valid store interface (without connecting)
  const redisStore = mod.createRedisStore("redis://fake:6379");
  assert(typeof redisStore.slidingWindowCount === "function", "Redis store has slidingWindowCount");
  assert(typeof redisStore.slidingWindowAdd === "function", "Redis store has slidingWindowAdd");
  assert(typeof redisStore.tokenBucketCheck === "function", "Redis store has tokenBucketCheck");
  assert(typeof redisStore.tokenBucketConsume === "function", "Redis store has tokenBucketConsume");
  assert(typeof redisStore.recordViolation === "function", "Redis store has recordViolation");
  assert(typeof redisStore.getAbuseEntry === "function", "Redis store has getAbuseEntry");
  assert(typeof redisStore.getRecentViolations === "function", "Redis store has getRecentViolations");
  assert(typeof redisStore.getTopOffenders === "function", "Redis store has getTopOffenders");
  assert(typeof redisStore.cleanup === "function", "Redis store has cleanup");

  // =========================================================================
  // PHASE 20: SOURCE CODE — NO OLD GLOBALS
  // =========================================================================

  section("Phase 20: Source Code — Clean Migration");

  const rateLimitSource = readFileSync(join(PROJECT_ROOT, "src/lib/rate-limit.ts"), "utf-8");

  // Should not have the old global store Map at module level
  assert(
    !rateLimitSource.includes("const store = new Map<string, RateLimitEntry>()"),
    "Old global in-memory store is removed",
  );

  // Should have Redis support
  assert(
    rateLimitSource.includes("createRedisStore"),
    "Has createRedisStore factory",
  );

  // Should have policy tiers
  assert(
    rateLimitSource.includes("PolicyTier"),
    "Has PolicyTier type",
  );

  // Should have abuse telemetry
  assert(
    rateLimitSource.includes("AbuseEntry"),
    "Has AbuseEntry type",
  );

  // Should have escalation
  assert(
    rateLimitSource.includes("ESCALATION_FACTORS"),
    "Has escalation factors",
  );

  // Should have the new rate limit configs
  assert(
    rateLimitSource.includes("RATE_LIMIT_AUTH"),
    "Has RATE_LIMIT_AUTH config",
  );
  assert(
    rateLimitSource.includes("RATE_LIMIT_MODERATION"),
    "Has RATE_LIMIT_MODERATION config",
  );

  // =========================================================================
  // SUMMARY
  // =========================================================================

  console.log(`\n${"═".repeat(60)}`);
  console.log(
    `  RESULTS: ${passed} passed, ${failed} failed (${totalAssertions} assertions)`,
  );
  console.log(`${"═".repeat(60)}`);

  // Reset store at the end
  mod.resetRateLimitStore();

  if (failed > 0) {
    console.error(`\n❌ ${failed} test(s) FAILED\n`);
  } else {
    console.log(`\n✅ All ${passed} tests passed\n`);
  }



    expect(failed).toBe(0);
  });
});
