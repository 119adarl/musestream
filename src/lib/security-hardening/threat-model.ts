/**
 * =============================================================================
 * STRIDE THREAT MODEL — Full security threat analysis for MuseStream
 * =============================================================================
 *
 * Covers all major assets:
 *   • User accounts & sessions
 *   • Tour generation APIs
 *   • TTS spend / cost abuse
 *   • Billing flows (Stripe)
 *   • Admin dashboards
 *   • Moderation queues
 *   • Webhook handlers
 *   • Partner SDK / API keys
 *
 * STRIDE categories:
 *   S — Spoofing Identity
 *   T — Tampering with Data
 *   R — Repudiation
 *   I — Information Disclosure
 *   D — Denial of Service
 *   E — Elevation of Privilege
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type STRIDECategory = "S" | "T" | "R" | "I" | "D" | "E";

export type ThreatSeverity = "critical" | "high" | "medium" | "low";

export type AssetCategory =
  | "user_accounts"
  | "tour_api"
  | "tts_spend"
  | "billing"
  | "admin_dashboard"
  | "moderation"
  | "webhooks"
  | "partner_sdk"
  | "data_store"
  | "session_management";

export interface Threat {
  /** Unique threat ID (e.g., "S-ACCT-001") */
  id: string;
  /** STRIDE category */
  stride: STRIDECategory;
  /** Affected asset */
  asset: AssetCategory;
  /** Threat title */
  title: string;
  /** Detailed attack scenario */
  attackScenario: string;
  /** Severity (critical/high/medium/low) */
  severity: ThreatSeverity;
  /** Likelihood (1-5 scale) */
  likelihood: number;
  /** Impact (1-5 scale) */
  impact: number;
  /** Risk score (likelihood × impact) */
  riskScore: number;
  /** Assets at risk */
  blastRadius: string[];
  /** Current mitigations already in place */
  existingMitigations: string[];
  /** Required additional mitigations */
  requiredMitigations: string[];
  /** Whether this threat is currently mitigated */
  mitigated: boolean;
}

export interface ThreatModelSummary {
  totalThreats: number;
  bySeverity: Record<ThreatSeverity, number>;
  bySTRIDE: Record<STRIDECategory, number>;
  byAsset: Record<string, number>;
  mitigated: number;
  unmitigated: number;
  topUnmitigated: Threat[];
}

// =============================================================================
// STRIDE LABELS
// =============================================================================

export const STRIDE_LABELS: Record<STRIDECategory, string> = {
  S: "Spoofing Identity",
  T: "Tampering with Data",
  R: "Repudiation",
  I: "Information Disclosure",
  D: "Denial of Service",
  E: "Elevation of Privilege",
};

// =============================================================================
// THREAT CATALOG
// =============================================================================

export const THREAT_CATALOG: Threat[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // USER ACCOUNTS & SESSIONS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "S-ACCT-001",
    stride: "S",
    asset: "user_accounts",
    title: "Credential stuffing on login endpoint",
    attackScenario:
      "Attacker uses leaked credential databases to attempt automated login. No CAPTCHA or progressive delay blocks high-volume attempts beyond IP-level rate limiting.",
    severity: "high",
    likelihood: 4,
    impact: 4,
    riskScore: 16,
    blastRadius: ["user accounts", "billing data", "tour history", "personal preferences"],
    existingMitigations: [
      "NextAuth session management",
      "Middleware RBAC enforcement",
      "Rate limiting on auth endpoints (RATE-002 audit check)",
    ],
    requiredMitigations: [
      "Implement progressive delay after 3 failed attempts per account",
      "Add CAPTCHA after 5 failed attempts from same IP",
      "Emit account_lockout event for SIEM after 10 failed attempts",
      "Enforce bcrypt cost factor ≥ 12",
    ],
    mitigated: false,
  },
  {
    id: "S-ACCT-002",
    stride: "S",
    asset: "session_management",
    title: "Session token replay after logout",
    attackScenario:
      "User logs out but session token remains valid. Attacker who intercepted the token (via XSS, shared device, or network sniffing) can replay it.",
    severity: "medium",
    likelihood: 3,
    impact: 4,
    riskScore: 12,
    blastRadius: ["user account", "billing access", "tour generation"],
    existingMitigations: [
      "HTTPS enforced via upgrade-insecure-requests CSP",
      "HttpOnly session cookies (NextAuth default)",
    ],
    requiredMitigations: [
      "Server-side session invalidation on logout (not just cookie clear)",
      "Short session TTL (max 24h) with refresh token rotation",
      "Bind session to fingerprint (IP class + UA hash)",
    ],
    mitigated: false,
  },
  {
    id: "S-ACCT-003",
    stride: "S",
    asset: "user_accounts",
    title: "OAuth account hijacking via unverified email",
    attackScenario:
      "Attacker creates an OAuth account (Google/GitHub) with victim's email before victim registers. When victim later signs in with password, attacker's OAuth session may link to same account.",
    severity: "high",
    likelihood: 2,
    impact: 5,
    riskScore: 10,
    blastRadius: ["user account", "billing", "personal data"],
    existingMitigations: [
      "NextAuth account linking requires email verification",
    ],
    requiredMitigations: [
      "Enforce email verification before account linking",
      "Require re-authentication before linking new OAuth provider",
      "Send notification email when new provider is linked",
    ],
    mitigated: false,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // TOUR GENERATION API
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "T-TOUR-001",
    stride: "T",
    asset: "tour_api",
    title: "Prompt injection via museum name / exhibit title",
    attackScenario:
      "Attacker crafts a museum name or exhibit description containing LLM prompt injection. Tour generation pipeline passes this data to the LLM, leading to manipulated tour content, data exfiltration, or inappropriate output.",
    severity: "critical",
    likelihood: 4,
    impact: 5,
    riskScore: 20,
    blastRadius: ["tour content integrity", "brand reputation", "user safety", "LLM cost"],
    existingMitigations: [
      "Tour eval harness checks factuality and narrative quality",
      "Moderation queue for flagged content",
    ],
    requiredMitigations: [
      "Sanitize all user-controlled inputs before LLM prompt assembly",
      "Use structured prompt templates with input delimiters (```xml``` fences)",
      "Add output guardrails: regex filter for PII, URLs, code blocks in tour text",
      "Log and alert on anomalous output length or content patterns",
    ],
    mitigated: false,
  },
  {
    id: "D-TOUR-002",
    stride: "D",
    asset: "tour_api",
    title: "Tour generation abuse — cost amplification",
    attackScenario:
      "Attacker creates many accounts or abuses free tier to trigger expensive LLM calls. Each tour generation costs ~$0.03-0.15 in API calls. 10,000 requests = $300-1,500 in LLM spend.",
    severity: "high",
    likelihood: 4,
    impact: 4,
    riskScore: 16,
    blastRadius: ["infrastructure cost", "API availability for legitimate users"],
    existingMitigations: [
      "Plan-based tour limits (1/10/unlimited per tier)",
      "Rate limiting on /api/tour/generate",
    ],
    requiredMitigations: [
      "Enforce strict per-user daily cap even for unlimited plans (e.g., 50/day)",
      "Add cost tracking per user with anomaly detection",
      "Implement progressive backoff for rapid sequential generation",
      "Require email verification before first tour generation",
    ],
    mitigated: false,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // TTS SPEND
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "D-TTS-001",
    stride: "D",
    asset: "tts_spend",
    title: "TTS cost abuse via bulk audio generation",
    attackScenario:
      "Attacker repeatedly requests TTS audio for maximum-length tours to drain ElevenLabs/Edge TTS budget. Premium voices cost ~$0.30/1000 chars. A single long tour ≈ 10,000 chars = $3. 1,000 requests = $3,000.",
    severity: "high",
    likelihood: 3,
    impact: 5,
    riskScore: 15,
    blastRadius: ["TTS budget", "ElevenLabs API availability", "service degradation for all users"],
    existingMitigations: [
      "TTS tier gating (free tier gets Edge TTS only, not ElevenLabs)",
      "Rate limiting on /api/voice/tts",
      "TTS quality gate in build pipeline",
    ],
    requiredMitigations: [
      "Per-user daily TTS character budget (e.g., 50K chars/day free, 200K plus, 500K pro)",
      "Circuit breaker: halt all TTS if daily spend exceeds threshold",
      "Cache TTS audio by content hash to avoid regeneration",
      "Require solved CAPTCHA for anonymous TTS requests",
    ],
    mitigated: false,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // BILLING / STRIPE
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "T-BILL-001",
    stride: "T",
    asset: "billing",
    title: "Webhook replay attack on Stripe endpoint",
    attackScenario:
      "Attacker intercepts a valid Stripe webhook payload and replays it to trigger duplicate subscription activations or refunds. Even though signature is valid, the timestamp may be stale.",
    severity: "high",
    likelihood: 2,
    impact: 5,
    riskScore: 10,
    blastRadius: ["subscription state", "revenue", "user entitlements"],
    existingMitigations: [
      "Stripe signature verification (verifyWebhookSignature)",
      "Idempotency via webhook ledger (processWebhookEvent)",
      "Dead-letter queue for failed events",
    ],
    requiredMitigations: [
      "Enforce Stripe timestamp tolerance (reject events older than 5 minutes)",
      "Log all webhook replay attempts for forensic analysis",
      "Alert on >3 replays of same event ID within 1 hour",
    ],
    mitigated: true, // Partially: idempotency key handles replay, but timestamp tolerance needed
  },
  {
    id: "E-BILL-002",
    stride: "E",
    asset: "billing",
    title: "Plan ID manipulation in checkout flow",
    attackScenario:
      "Attacker modifies the planId parameter in the checkout request to get a Pro plan at Plus pricing, or manipulates client-side plan metadata to bypass server-side plan resolution.",
    severity: "critical",
    likelihood: 3,
    impact: 5,
    riskScore: 15,
    blastRadius: ["revenue", "plan entitlements", "TTS budget exposure"],
    existingMitigations: [
      "Server-side plan lookup from PLANS constant (checkout.ts line 41)",
      "Stripe Price ID resolved server-side (not from client input)",
    ],
    requiredMitigations: [
      "Validate planId is one of the known PlanId literals (reject unknown)",
      "Verify Stripe Price ID matches expected plan in webhook handler",
      "Audit log all plan changes with before/after state",
    ],
    mitigated: true, // Server-side plan lookup is strong, but needs validation
  },
  {
    id: "T-BILL-003",
    stride: "T",
    asset: "billing",
    title: "IDOR on subscription management endpoints",
    attackScenario:
      "Attacker changes another user's subscription by manipulating userId in the changePlan or cancelSubscription request body. If handler trusts client-supplied userId without matching session.",
    severity: "critical",
    likelihood: 3,
    impact: 5,
    riskScore: 15,
    blastRadius: ["other users' subscriptions", "billing integrity"],
    existingMitigations: [
      "Auth middleware on billing routes (AUTH-004 check)",
    ],
    requiredMitigations: [
      "Always derive userId from server session, never from request body",
      "Add defense-in-depth: compare request userId to session userId",
      "Audit log all subscription mutations",
    ],
    mitigated: false,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // ADMIN DASHBOARD
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "E-ADMIN-001",
    stride: "E",
    asset: "admin_dashboard",
    title: "Privilege escalation via role manipulation",
    attackScenario:
      "Attacker with curator role modifies their own role field in a request to museum_admin or super_admin. If any admin API accepts role as a mutable parameter.",
    severity: "critical",
    likelihood: 2,
    impact: 5,
    riskScore: 10,
    blastRadius: ["all admin functions", "user data", "billing", "moderation"],
    existingMitigations: [
      "RBAC enforcement in middleware (middleware.ts)",
      "Role hierarchy check (hasMinimumRole)",
      "Defense-in-depth audit check (DEPTH-001)",
    ],
    requiredMitigations: [
      "Role changes require super_admin AND a second super_admin approval",
      "Immutable role field in all non-super-admin API handlers",
      "Audit log all role changes with actor identity",
      "Alert on any role change event",
    ],
    mitigated: false,
  },
  {
    id: "I-ADMIN-002",
    stride: "I",
    asset: "admin_dashboard",
    title: "Admin API leaks user PII in error responses",
    attackScenario:
      "Admin API error handlers include stack traces, database queries, or full user objects in error responses, leaking emails, stripe IDs, or internal IDs to the browser console.",
    severity: "medium",
    likelihood: 3,
    impact: 3,
    riskScore: 9,
    blastRadius: ["user PII", "internal architecture details"],
    existingMitigations: [
      "API routes return no-cache headers",
    ],
    requiredMitigations: [
      "Standardized error response format that strips stack traces in production",
      "Never return full user objects — use explicit response DTOs",
      "Log full errors server-side, return only error codes to clients",
    ],
    mitigated: false,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // MODERATION
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "D-MOD-001",
    stride: "D",
    asset: "moderation",
    title: "Moderation queue flooding",
    attackScenario:
      "Attacker submits thousands of bogus moderation reports to bury legitimate reports and overwhelm curator review capacity. /api/moderation/report is public and rate-limited but limits may be insufficient.",
    severity: "medium",
    likelihood: 3,
    impact: 3,
    riskScore: 9,
    blastRadius: ["moderation workflow", "curator productivity", "content quality"],
    existingMitigations: [
      "Rate limiting on /api/moderation/report",
      "Public route intentionally (visitors can report without account)",
    ],
    requiredMitigations: [
      "Tighter rate limit: max 3 reports per IP per hour",
      "Require honeypot field or invisible CAPTCHA for anonymous reports",
      "Auto-deduplicate reports for the same content",
      "Priority queue: authenticated reports reviewed before anonymous",
    ],
    mitigated: false,
  },
  {
    id: "T-MOD-002",
    stride: "T",
    asset: "moderation",
    title: "XSS via moderation report content",
    attackScenario:
      "Attacker includes malicious HTML/JS in a moderation report body. When a curator opens the report in the admin dashboard, the script executes in their authenticated session, potentially stealing their session token or performing admin actions.",
    severity: "critical",
    likelihood: 3,
    impact: 5,
    riskScore: 15,
    blastRadius: ["curator session", "admin operations", "all moderation actions"],
    existingMitigations: [
      "CSP with strict-dynamic (blocks inline scripts without nonce)",
      "React's default XSS protection (JSX escapes by default)",
    ],
    requiredMitigations: [
      "Sanitize all user-submitted text with DOMPurify or equivalent before storage",
      "Output-encode all moderation report fields when rendering",
      "Never use dangerouslySetInnerHTML for user content",
      "Add input length limits (max 2000 chars for report body)",
    ],
    mitigated: false,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // WEBHOOKS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "S-WH-001",
    stride: "S",
    asset: "webhooks",
    title: "Webhook spoofing via missing signature verification",
    attackScenario:
      "Attacker sends crafted HTTP requests to webhook endpoints without valid signatures. If any webhook handler processes requests without signature verification, attacker can trigger arbitrary state changes.",
    severity: "critical",
    likelihood: 3,
    impact: 5,
    riskScore: 15,
    blastRadius: ["subscription state", "billing", "email delivery", "user accounts"],
    existingMitigations: [
      "Stripe webhook signature verification (verifyWebhookSignature)",
      "HTTP-001 audit check catches missing signature verification",
      "Webhook processor enforces idempotency",
    ],
    requiredMitigations: [
      "Ensure ALL webhook endpoints verify signatures (not just Stripe)",
      "Reject requests without matching signature header entirely (400, no processing)",
      "Log all signature verification failures for SIEM",
    ],
    mitigated: true, // Stripe verified; email webhook needs audit
  },
  {
    id: "T-WH-002",
    stride: "T",
    asset: "webhooks",
    title: "Partner webhook HMAC bypass",
    attackScenario:
      "Attacker targets partner SDK webhook delivery endpoint. If the signing secret is weak or the HMAC comparison uses a timing-vulnerable string comparison, attacker can forge webhook payloads.",
    severity: "high",
    likelihood: 2,
    impact: 4,
    riskScore: 8,
    blastRadius: ["partner data integrity", "tour state", "visitor sessions"],
    existingMitigations: [
      "Partner SDK uses per-webhook signing secrets (whsec_xxxxx)",
      "HMAC signature computation on delivery",
    ],
    requiredMitigations: [
      "Use constant-time comparison for HMAC verification",
      "Minimum 32-byte signing secrets (256 bits of entropy)",
      "Secret rotation support with dual-secret grace period",
    ],
    mitigated: false,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // PARTNER SDK
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "S-SDK-001",
    stride: "S",
    asset: "partner_sdk",
    title: "API key exfiltration from client-side embed",
    attackScenario:
      "Partner embeds MuseStream SDK with API key in client-side JavaScript. Attacker extracts the key from page source and uses it to make unauthorized API calls, consuming the partner's quota.",
    severity: "medium",
    likelihood: 4,
    impact: 3,
    riskScore: 12,
    blastRadius: ["partner quota", "partner billing", "API availability"],
    existingMitigations: [
      "API keys scoped to specific origins (CORS)",
      "Rate limiting per key",
      "Separate key ID (public) from secret (server-only)",
    ],
    requiredMitigations: [
      "Enforce origin validation on ALL embed key requests",
      "Publishable keys for client-side (read-only, origin-locked)",
      "Secret keys for server-to-server only (never in browser)",
      "Usage anomaly detection: alert partner on 3× normal usage",
    ],
    mitigated: false,
  },
  {
    id: "E-SDK-002",
    stride: "E",
    asset: "partner_sdk",
    title: "Tenant isolation escape via museumId manipulation",
    attackScenario:
      "Partner with restricted museum access manipulates museumId in API requests to access tours from museums outside their allowed list. If isolation check is client-side only.",
    severity: "high",
    likelihood: 3,
    impact: 4,
    riskScore: 12,
    blastRadius: ["museum data for unauthorized tenants", "content leakage"],
    existingMitigations: [
      "canAccessMuseum() server-side check in tenant-manager.ts",
      "allowedMuseumIds enforced in handleSDKInit and createVisitorSession",
    ],
    requiredMitigations: [
      "Enforce museum access check on EVERY API call, not just init",
      "Log and alert on repeated access attempts to unauthorized museums",
      "Return generic 404 (not 403) to prevent museum ID enumeration",
    ],
    mitigated: true, // Server-side enforcement exists
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DATA STORE
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "I-DATA-001",
    stride: "I",
    asset: "data_store",
    title: "Database query injection via unsanitized parameters",
    attackScenario:
      "Attacker injects malicious strings into API parameters that are passed directly to Prisma queries. While Prisma parameterizes queries by default, raw queries or string concatenation could bypass this.",
    severity: "high",
    likelihood: 2,
    impact: 5,
    riskScore: 10,
    blastRadius: ["all database records", "user PII", "billing data"],
    existingMitigations: [
      "Prisma ORM with parameterized queries by default",
      "No known raw SQL usage in the codebase",
    ],
    requiredMitigations: [
      "Ban prisma.$queryRaw and prisma.$executeRaw in linting rules",
      "Input validation schemas on all API inputs (typed and bounded)",
      "Regular dependency audit for Prisma CVEs",
    ],
    mitigated: true, // Prisma parameterization is strong
  },
  {
    id: "R-DATA-002",
    stride: "R",
    asset: "data_store",
    title: "Missing audit trail for admin mutations",
    attackScenario:
      "Admin performs destructive action (delete user, modify subscription, approve moderation) with no audit log. If the action is disputed, there is no forensic trail.",
    severity: "medium",
    likelihood: 3,
    impact: 3,
    riskScore: 9,
    blastRadius: ["accountability", "compliance", "forensic investigation"],
    existingMitigations: [
      "Webhook ledger for Stripe events",
      "PostHog event tracking",
    ],
    requiredMitigations: [
      "Append-only admin audit log for all mutations",
      "Include actor identity, timestamp, action, before/after state",
      "Immutable storage (prevent deletion of audit records)",
      "90-day retention minimum for compliance",
    ],
    mitigated: false,
  },
];

// =============================================================================
// ANALYSIS FUNCTIONS
// =============================================================================

/** Build a threat model summary from the catalog */
export function buildThreatModelSummary(threats?: Threat[]): ThreatModelSummary {
  const catalog = threats || THREAT_CATALOG;

  const bySeverity: Record<ThreatSeverity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  const bySTRIDE: Record<STRIDECategory, number> = { S: 0, T: 0, R: 0, I: 0, D: 0, E: 0 };
  const byAsset: Record<string, number> = {};

  let mitigated = 0;
  let unmitigated = 0;

  for (const t of catalog) {
    bySeverity[t.severity]++;
    bySTRIDE[t.stride]++;
    byAsset[t.asset] = (byAsset[t.asset] || 0) + 1;
    if (t.mitigated) mitigated++;
    else unmitigated++;
  }

  const topUnmitigated = catalog
    .filter((t) => !t.mitigated)
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 10);

  return {
    totalThreats: catalog.length,
    bySeverity,
    bySTRIDE,
    byAsset,
    mitigated,
    unmitigated,
    topUnmitigated,
  };
}

/** Get threats by severity threshold */
export function getThreatsAboveSeverity(
  minSeverity: ThreatSeverity,
  threats?: Threat[],
): Threat[] {
  const rank: Record<ThreatSeverity, number> = { low: 0, medium: 1, high: 2, critical: 3 };
  return (threats || THREAT_CATALOG).filter((t) => rank[t.severity] >= rank[minSeverity]);
}

/** Get unmitigated threats sorted by risk */
export function getUnmitigatedThreats(threats?: Threat[]): Threat[] {
  return (threats || THREAT_CATALOG)
    .filter((t) => !t.mitigated)
    .sort((a, b) => b.riskScore - a.riskScore);
}

/** Get threats for a specific asset */
export function getThreatsByAsset(asset: AssetCategory, threats?: Threat[]): Threat[] {
  return (threats || THREAT_CATALOG).filter((t) => t.asset === asset);
}

/** Compute residual risk score (sum of unmitigated risk scores) */
export function computeResidualRisk(threats?: Threat[]): {
  totalRisk: number;
  residualRisk: number;
  mitigationCoverage: number;
} {
  const catalog = threats || THREAT_CATALOG;
  const totalRisk = catalog.reduce((s, t) => s + t.riskScore, 0);
  const residualRisk = catalog
    .filter((t) => !t.mitigated)
    .reduce((s, t) => s + t.riskScore, 0);
  const mitigationCoverage =
    totalRisk > 0 ? Math.round(((totalRisk - residualRisk) / totalRisk) * 100) : 100;

  return { totalRisk, residualRisk, mitigationCoverage };
}

/** Format the threat model as a text report */
export function formatThreatModelReport(threats?: Threat[]): string {
  const summary = buildThreatModelSummary(threats);
  const risk = computeResidualRisk(threats);
  const lines: string[] = [];

  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push("  MUSESTREAM STRIDE THREAT MODEL");
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push("");
  lines.push("  SUMMARY");
  lines.push(`    Total threats .............. ${summary.totalThreats}`);
  lines.push(`    Critical .................. ${summary.bySeverity.critical}`);
  lines.push(`    High ...................... ${summary.bySeverity.high}`);
  lines.push(`    Medium .................... ${summary.bySeverity.medium}`);
  lines.push(`    Low ....................... ${summary.bySeverity.low}`);
  lines.push(`    Mitigated ................. ${summary.mitigated}`);
  lines.push(`    Unmitigated ............... ${summary.unmitigated}`);
  lines.push(`    Mitigation coverage ....... ${risk.mitigationCoverage}%`);
  lines.push(`    Residual risk score ....... ${risk.residualRisk}/${risk.totalRisk}`);
  lines.push("");
  lines.push("  STRIDE DISTRIBUTION");
  for (const [cat, label] of Object.entries(STRIDE_LABELS)) {
    const count = summary.bySTRIDE[cat as STRIDECategory];
    lines.push(`    ${cat} — ${label.padEnd(28)} ${count}`);
  }
  lines.push("");
  lines.push("  TOP UNMITIGATED THREATS");
  for (const t of summary.topUnmitigated.slice(0, 5)) {
    lines.push(`    [${t.severity.toUpperCase().padEnd(8)}] ${t.id}: ${t.title} (risk: ${t.riskScore})`);
  }
  lines.push("");
  lines.push("═══════════════════════════════════════════════════════════════════");

  return lines.join("\n");
}
