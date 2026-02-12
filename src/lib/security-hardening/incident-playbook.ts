/**
 * =============================================================================
 * INCIDENT RESPONSE PLAYBOOK — MuseStream security incident procedures
 * =============================================================================
 *
 * Three primary playbooks:
 *   1. ACCOUNT COMPROMISE — Stolen credentials, session hijack, OAuth takeover
 *   2. API ABUSE — Cost amplification, scraping, rate limit evasion, DDoS
 *   3. PAYMENT FRAUD — Stolen cards, chargeback fraud, coupon abuse
 *
 * Each playbook includes:
 *   • Detection signals (how we know it's happening)
 *   • Severity classification
 *   • Containment steps (stop the bleeding)
 *   • Investigation procedures
 *   • Recovery steps
 *   • Post-incident actions
 *   • Communication templates
 *   • Escalation matrix
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type IncidentSeverity = "P1" | "P2" | "P3" | "P4";
export type IncidentStatus = "detected" | "triaged" | "contained" | "investigating" | "resolved" | "post_mortem";
export type PlaybookCategory = "account_compromise" | "api_abuse" | "payment_fraud";

export interface DetectionSignal {
  name: string;
  source: string;
  threshold: string;
  automatable: boolean;
}

export interface PlaybookStep {
  order: number;
  action: string;
  owner: string;
  timeTarget: string;
  automated: boolean;
  commands?: string[];
}

export interface CommunicationTemplate {
  audience: string;
  channel: string;
  template: string;
  timing: string;
}

export interface EscalationRule {
  condition: string;
  escalateTo: string;
  timeLimit: string;
}

export interface IncidentPlaybook {
  id: string;
  category: PlaybookCategory;
  title: string;
  description: string;
  severity: IncidentSeverity;
  detectionSignals: DetectionSignal[];
  containment: PlaybookStep[];
  investigation: PlaybookStep[];
  recovery: PlaybookStep[];
  postIncident: PlaybookStep[];
  communications: CommunicationTemplate[];
  escalation: EscalationRule[];
}

// =============================================================================
// SEVERITY MATRIX
// =============================================================================

export const SEVERITY_MATRIX: Record<IncidentSeverity, {
  name: string;
  responseTime: string;
  description: string;
  examples: string[];
}> = {
  P1: {
    name: "Critical",
    responseTime: "15 minutes",
    description: "Active exploitation with data loss or service disruption",
    examples: [
      "Mass account takeover in progress",
      "Billing system compromised — unauthorized charges",
      "Database breach with PII exposure",
      "Production service completely down due to attack",
    ],
  },
  P2: {
    name: "High",
    responseTime: "1 hour",
    description: "Confirmed vulnerability being exploited, limited scope",
    examples: [
      "Single admin account compromised",
      "TTS cost amplification in progress ($500+ burn)",
      "Credential stuffing attack with confirmed account access",
      "Partner API key leaked and actively used",
    ],
  },
  P3: {
    name: "Medium",
    responseTime: "4 hours",
    description: "Suspicious activity, no confirmed exploitation",
    examples: [
      "Elevated failed login rate from multiple IPs",
      "Unusual API usage pattern from single user",
      "Multiple chargeback requests from different accounts",
      "Anomalous webhook delivery failure rate",
    ],
  },
  P4: {
    name: "Low",
    responseTime: "24 hours",
    description: "Security concern, no active threat",
    examples: [
      "Dependency vulnerability disclosed (no known exploit)",
      "Security misconfiguration found in staging",
      "Single suspicious report from user",
      "Expired API key usage attempt",
    ],
  },
};

// =============================================================================
// PLAYBOOK 1: ACCOUNT COMPROMISE
// =============================================================================

export const ACCOUNT_COMPROMISE_PLAYBOOK: IncidentPlaybook = {
  id: "PB-ACCT-001",
  category: "account_compromise",
  title: "Account Compromise Response",
  description: "Response procedure when user credentials are stolen, sessions are hijacked, or OAuth accounts are taken over.",
  severity: "P1",

  detectionSignals: [
    {
      name: "Rapid failed login attempts per account",
      source: "Security event log / Redis rate limiter",
      threshold: "≥ 10 failed attempts for same email in 15 minutes",
      automatable: true,
    },
    {
      name: "Login from anomalous location",
      source: "GeoIP + session fingerprint comparison",
      threshold: "Login from country never seen for this user + different device",
      automatable: true,
    },
    {
      name: "Session used from multiple IPs simultaneously",
      source: "Middleware fingerprint validation",
      threshold: "Same session ID from 2+ IP classes within 5 minutes",
      automatable: true,
    },
    {
      name: "Password changed + billing modified in rapid succession",
      source: "Audit log correlation",
      threshold: "Password change followed by plan upgrade within 10 minutes",
      automatable: true,
    },
    {
      name: "User-reported compromise",
      source: "Support ticket / in-app report",
      threshold: "Any user report of unauthorized access",
      automatable: false,
    },
  ],

  containment: [
    { order: 1, action: "Invalidate all active sessions for the compromised account", owner: "On-call engineer", timeTarget: "< 5 min", automated: true, commands: ["revokeAllSessions(userId)"] },
    { order: 2, action: "Force password reset — send reset email to verified address", owner: "On-call engineer", timeTarget: "< 5 min", automated: true, commands: ["forcePasswordReset(userId)"] },
    { order: 3, action: "Temporarily lock account (prevent login)", owner: "On-call engineer", timeTarget: "< 5 min", automated: true, commands: ["lockAccount(userId, '24h')"] },
    { order: 4, action: "Freeze billing — prevent plan changes and new charges", owner: "On-call engineer", timeTarget: "< 10 min", automated: true, commands: ["freezeBilling(userId)"] },
    { order: 5, action: "Revoke all API keys associated with the account", owner: "On-call engineer", timeTarget: "< 10 min", automated: true },
    { order: 6, action: "Block attacker IPs at WAF/CDN level", owner: "Infrastructure", timeTarget: "< 15 min", automated: false },
  ],

  investigation: [
    { order: 1, action: "Pull complete audit trail for the account (last 30 days)", owner: "Security engineer", timeTarget: "< 30 min", automated: true },
    { order: 2, action: "Identify attack vector (credential stuffing, phishing, OAuth, session theft)", owner: "Security engineer", timeTarget: "< 1 hour", automated: false },
    { order: 3, action: "Determine scope: what data was accessed or modified", owner: "Security engineer", timeTarget: "< 1 hour", automated: false },
    { order: 4, action: "Check for lateral movement (same attacker IP → other accounts)", owner: "Security engineer", timeTarget: "< 2 hours", automated: true },
    { order: 5, action: "Review billing mutations — check for unauthorized charges or refunds", owner: "Security engineer", timeTarget: "< 2 hours", automated: true },
    { order: 6, action: "Preserve evidence: export logs, screenshots, network traces", owner: "Security engineer", timeTarget: "< 4 hours", automated: false },
  ],

  recovery: [
    { order: 1, action: "Revert any unauthorized data changes (plan, profile, tours)", owner: "On-call engineer", timeTarget: "< 1 hour", automated: false },
    { order: 2, action: "Issue refund for any unauthorized charges", owner: "Billing team", timeTarget: "< 4 hours", automated: false },
    { order: 3, action: "Unlock account after password reset is complete", owner: "On-call engineer", timeTarget: "After user action", automated: true },
    { order: 4, action: "Require MFA setup on re-login (if not already enabled)", owner: "On-call engineer", timeTarget: "After unlock", automated: true },
    { order: 5, action: "Notify user with incident summary and actions taken", owner: "Customer success", timeTarget: "< 4 hours", automated: false },
  ],

  postIncident: [
    { order: 1, action: "Write internal incident report (timeline, root cause, impact)", owner: "Security engineer", timeTarget: "< 48 hours", automated: false },
    { order: 2, action: "Update detection rules based on attack pattern", owner: "Security engineer", timeTarget: "< 1 week", automated: false },
    { order: 3, action: "If breach affected > 100 users, notify regulatory authority (GDPR Art. 33)", owner: "Legal", timeTarget: "< 72 hours", automated: false },
    { order: 4, action: "Conduct tabletop exercise with updated playbook", owner: "Security lead", timeTarget: "< 2 weeks", automated: false },
  ],

  communications: [
    {
      audience: "Affected user",
      channel: "Email",
      template: "We detected unauthorized access to your MuseStream account on {{date}}. We have secured your account by forcing a password reset and invalidating all sessions. Please reset your password at {{resetLink}}. If you notice any unauthorized charges, they will be refunded automatically.",
      timing: "Within 4 hours of detection",
    },
    {
      audience: "Internal team",
      channel: "Slack #security-incidents",
      template: "🚨 P{{severity}} Account Compromise — {{accountCount}} account(s) affected. Attack vector: {{vector}}. Status: {{status}}. ETA to containment: {{eta}}.",
      timing: "Immediately on detection",
    },
    {
      audience: "Executive team",
      channel: "Email",
      template: "Security Incident Summary: {{count}} user account(s) compromised via {{vector}}. Contained in {{containmentTime}}. No billing data exposed. Full incident report to follow.",
      timing: "Within 24 hours",
    },
  ],

  escalation: [
    { condition: "> 10 accounts compromised", escalateTo: "CTO + Legal", timeLimit: "30 minutes" },
    { condition: "Billing data modified", escalateTo: "CFO + Stripe support", timeLimit: "1 hour" },
    { condition: "Admin account compromised", escalateTo: "CTO + all super_admins", timeLimit: "15 minutes" },
    { condition: "PII data exfiltrated", escalateTo: "CEO + Legal + DPO", timeLimit: "1 hour" },
  ],
};

// =============================================================================
// PLAYBOOK 2: API ABUSE
// =============================================================================

export const API_ABUSE_PLAYBOOK: IncidentPlaybook = {
  id: "PB-API-001",
  category: "api_abuse",
  title: "API Abuse Response",
  description: "Response procedure for cost amplification attacks, scraping, rate limit evasion, and DDoS targeting tour generation and TTS APIs.",
  severity: "P2",

  detectionSignals: [
    {
      name: "Daily TTS spend exceeds budget",
      source: "Cost tracking / circuit breaker",
      threshold: "> $500/day TTS spend (global) or > 5× user average",
      automatable: true,
    },
    {
      name: "Tour generation rate anomaly",
      source: "Rate limiter + per-user tracking",
      threshold: "> 50 tours/day for any single user",
      automatable: true,
    },
    {
      name: "API error rate spike",
      source: "Prometheus metrics",
      threshold: "5xx rate > 5% for > 5 minutes",
      automatable: true,
    },
    {
      name: "Distributed IP pattern with same behavior",
      source: "Request fingerprinting",
      threshold: "> 10 IPs with identical request patterns within 1 hour",
      automatable: true,
    },
    {
      name: "Account creation burst",
      source: "Registration rate limiter",
      threshold: "> 20 registrations from same IP range in 1 hour",
      automatable: true,
    },
  ],

  containment: [
    { order: 1, action: "Activate TTS circuit breaker (halt all TTS generation)", owner: "On-call engineer", timeTarget: "< 5 min", automated: true, commands: ["activateCircuitBreaker('tts')"] },
    { order: 2, action: "Block abusing IP ranges at WAF", owner: "Infrastructure", timeTarget: "< 15 min", automated: false },
    { order: 3, action: "Suspend accounts identified as abuse sources", owner: "On-call engineer", timeTarget: "< 15 min", automated: true },
    { order: 4, action: "Enable stricter rate limits (emergency mode)", owner: "On-call engineer", timeTarget: "< 15 min", automated: true },
    { order: 5, action: "Scale down TTS to Edge TTS only (disable ElevenLabs)", owner: "On-call engineer", timeTarget: "< 30 min", automated: true },
  ],

  investigation: [
    { order: 1, action: "Identify all accounts involved in the abuse", owner: "Security engineer", timeTarget: "< 1 hour", automated: true },
    { order: 2, action: "Calculate total cost impact (LLM + TTS + infrastructure)", owner: "Security engineer", timeTarget: "< 2 hours", automated: true },
    { order: 3, action: "Determine attack sophistication (single script vs. botnet)", owner: "Security engineer", timeTarget: "< 2 hours", automated: false },
    { order: 4, action: "Check if any stolen API keys were used", owner: "Security engineer", timeTarget: "< 1 hour", automated: true },
    { order: 5, action: "Review rate limit configuration for gaps", owner: "Security engineer", timeTarget: "< 4 hours", automated: false },
  ],

  recovery: [
    { order: 1, action: "Deactivate circuit breaker after abuse is contained", owner: "On-call engineer", timeTarget: "After containment", automated: true },
    { order: 2, action: "Re-enable ElevenLabs TTS with updated per-user budgets", owner: "On-call engineer", timeTarget: "After investigation", automated: true },
    { order: 3, action: "Issue partner credits if partner quota was consumed by abuse", owner: "Customer success", timeTarget: "< 24 hours", automated: false },
    { order: 4, action: "Deploy permanent rate limit improvements", owner: "Engineering", timeTarget: "< 1 week", automated: false },
  ],

  postIncident: [
    { order: 1, action: "Quantify total financial impact and report to finance", owner: "Security engineer", timeTarget: "< 48 hours", automated: false },
    { order: 2, action: "Implement detection improvements based on attack pattern", owner: "Engineering", timeTarget: "< 1 week", automated: false },
    { order: 3, action: "Update TTS and tour generation budgets if needed", owner: "Product", timeTarget: "< 1 week", automated: false },
    { order: 4, action: "Consider requiring email verification for all new accounts", owner: "Product", timeTarget: "< 2 weeks", automated: false },
  ],

  communications: [
    {
      audience: "Affected partners",
      channel: "Email",
      template: "We detected unusual API activity affecting your MuseStream integration. The issue has been resolved and your quota has been restored. Total impact: {{impact}}. We've implemented additional protections to prevent recurrence.",
      timing: "Within 24 hours",
    },
    {
      audience: "Internal team",
      channel: "Slack #security-incidents",
      template: "⚠️ P{{severity}} API Abuse — {{type}} attack detected. Cost impact: ${{cost}}. Source: {{source}}. Status: {{status}}.",
      timing: "Immediately",
    },
  ],

  escalation: [
    { condition: "Daily spend > $1,000", escalateTo: "CTO + CFO", timeLimit: "30 minutes" },
    { condition: "Service degradation for legitimate users", escalateTo: "CTO + Engineering lead", timeLimit: "15 minutes" },
    { condition: "Partner production traffic affected", escalateTo: "CTO + Head of partnerships", timeLimit: "1 hour" },
  ],
};

// =============================================================================
// PLAYBOOK 3: PAYMENT FRAUD
// =============================================================================

export const PAYMENT_FRAUD_PLAYBOOK: IncidentPlaybook = {
  id: "PB-PAY-001",
  category: "payment_fraud",
  title: "Payment Fraud Response",
  description: "Response procedure for stolen card usage, chargeback fraud, coupon/promotion abuse, and subscription manipulation.",
  severity: "P2",

  detectionSignals: [
    {
      name: "Stripe Radar high-risk flag",
      source: "Stripe Radar webhook",
      threshold: "Risk score > 75 or any Radar rule trigger",
      automatable: true,
    },
    {
      name: "Multiple chargebacks from different accounts",
      source: "Stripe chargeback webhook",
      threshold: "> 3 chargebacks in 24 hours",
      automatable: true,
    },
    {
      name: "Rapid plan upgrades then immediate cancellation",
      source: "Subscription webhook pattern",
      threshold: "Upgrade + cancel within 1 hour, repeated > 3 times",
      automatable: true,
    },
    {
      name: "Multiple accounts with same payment method",
      source: "Stripe customer fingerprint",
      threshold: "> 2 accounts sharing card fingerprint",
      automatable: true,
    },
    {
      name: "Promotion code abuse — same code, many accounts",
      source: "Checkout metadata",
      threshold: "> 5 uses of same promo from same IP range",
      automatable: true,
    },
  ],

  containment: [
    { order: 1, action: "Flag suspicious accounts — prevent further billing actions", owner: "On-call engineer", timeTarget: "< 15 min", automated: true },
    { order: 2, action: "Block compromised payment method in Stripe", owner: "Billing team", timeTarget: "< 30 min", automated: false },
    { order: 3, action: "Disable promotion codes if abuse detected", owner: "On-call engineer", timeTarget: "< 15 min", automated: true },
    { order: 4, action: "Freeze account creation from suspicious IP ranges", owner: "Infrastructure", timeTarget: "< 30 min", automated: false },
    { order: 5, action: "Downgrade fraudulent accounts to free tier", owner: "On-call engineer", timeTarget: "< 1 hour", automated: true },
  ],

  investigation: [
    { order: 1, action: "Review all transactions from flagged payment method (Stripe Dashboard)", owner: "Billing team", timeTarget: "< 1 hour", automated: false },
    { order: 2, action: "Cross-reference accounts by IP, device fingerprint, and email domain", owner: "Security engineer", timeTarget: "< 2 hours", automated: true },
    { order: 3, action: "Determine if cards are stolen (check BIN, issuing country mismatch)", owner: "Billing team", timeTarget: "< 2 hours", automated: false },
    { order: 4, action: "Calculate total fraud exposure (charges at risk of chargeback)", owner: "Finance", timeTarget: "< 4 hours", automated: false },
    { order: 5, action: "Gather evidence for Stripe dispute response", owner: "Billing team", timeTarget: "< 24 hours", automated: false },
  ],

  recovery: [
    { order: 1, action: "Issue proactive refunds for confirmed fraud (prevents chargebacks)", owner: "Billing team", timeTarget: "< 24 hours", automated: false },
    { order: 2, action: "Respond to Stripe disputes with evidence", owner: "Billing team", timeTarget: "< 5 days", automated: false },
    { order: 3, action: "Permanently ban identified fraud accounts", owner: "Security engineer", timeTarget: "< 24 hours", automated: true },
    { order: 4, action: "Review and tighten Stripe Radar rules", owner: "Billing team", timeTarget: "< 1 week", automated: false },
  ],

  postIncident: [
    { order: 1, action: "Report total financial impact to finance", owner: "Security engineer", timeTarget: "< 48 hours", automated: false },
    { order: 2, action: "Implement additional fraud detection signals", owner: "Engineering", timeTarget: "< 2 weeks", automated: false },
    { order: 3, action: "Consider requiring card verification (3D Secure) for all transactions", owner: "Product", timeTarget: "< 2 weeks", automated: false },
    { order: 4, action: "Review chargeback rate — Stripe flags accounts > 1%", owner: "Billing team", timeTarget: "Monthly", automated: true },
  ],

  communications: [
    {
      audience: "Stripe support",
      channel: "Stripe Dashboard / Email",
      template: "Reporting suspected fraud on MuseStream account ({{stripeCustomerId}}). {{fraudCount}} suspicious transactions totaling ${{amount}}. Evidence attached. Requesting card block and investigation.",
      timing: "Within 24 hours",
    },
    {
      audience: "Internal team",
      channel: "Slack #security-incidents",
      template: "💳 P{{severity}} Payment Fraud — {{type}} detected. {{count}} accounts, ${{amount}} at risk. Status: {{status}}.",
      timing: "Immediately",
    },
    {
      audience: "Executive team",
      channel: "Email",
      template: "Payment Fraud Incident: {{count}} fraudulent transactions detected totaling ${{amount}}. {{refunded}} proactively refunded. Chargeback exposure: ${{exposure}}. Stripe Radar rules updated.",
      timing: "Within 48 hours",
    },
  ],

  escalation: [
    { condition: "Fraud exposure > $5,000", escalateTo: "CFO + Legal", timeLimit: "1 hour" },
    { condition: "Chargeback rate > 0.5%", escalateTo: "CTO + CFO (Stripe account at risk)", timeLimit: "2 hours" },
    { condition: "Suspected insider fraud", escalateTo: "CEO + Legal", timeLimit: "30 minutes" },
  ],
};

// =============================================================================
// PLAYBOOK REGISTRY
// =============================================================================

export const ALL_PLAYBOOKS: IncidentPlaybook[] = [
  ACCOUNT_COMPROMISE_PLAYBOOK,
  API_ABUSE_PLAYBOOK,
  PAYMENT_FRAUD_PLAYBOOK,
];

/** Get a playbook by category */
export function getPlaybook(category: PlaybookCategory): IncidentPlaybook | undefined {
  return ALL_PLAYBOOKS.find((p) => p.category === category);
}

/** Get all automated containment steps across all playbooks */
export function getAutomatedContainmentSteps(): Array<{
  playbook: string;
  step: PlaybookStep;
}> {
  const steps: Array<{ playbook: string; step: PlaybookStep }> = [];
  for (const pb of ALL_PLAYBOOKS) {
    for (const step of pb.containment) {
      if (step.automated) {
        steps.push({ playbook: pb.id, step });
      }
    }
  }
  return steps;
}

/** Calculate total response time for a playbook's containment phase */
export function estimateContainmentTime(playbook: IncidentPlaybook): string {
  const steps = playbook.containment;
  if (steps.length === 0) return "N/A";
  // Return the time target of the last containment step
  return steps[steps.length - 1].timeTarget;
}

/** Format a playbook as a text report */
export function formatPlaybookReport(playbook: IncidentPlaybook): string {
  const lines: string[] = [];
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push(`  INCIDENT PLAYBOOK: ${playbook.title}`);
  lines.push(`  Severity: ${playbook.severity}  |  Category: ${playbook.category}`);
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push("");
  lines.push("  DETECTION SIGNALS:");
  for (const s of playbook.detectionSignals) {
    lines.push(`    • ${s.name} [${s.automatable ? "AUTO" : "MANUAL"}]`);
    lines.push(`      Source: ${s.source}  |  Threshold: ${s.threshold}`);
  }
  lines.push("");
  lines.push("  CONTAINMENT:");
  for (const s of playbook.containment) {
    lines.push(`    ${s.order}. [${s.timeTarget}] ${s.action} (${s.owner})${s.automated ? " ⚡" : ""}`);
  }
  lines.push("");
  lines.push("  INVESTIGATION:");
  for (const s of playbook.investigation) {
    lines.push(`    ${s.order}. [${s.timeTarget}] ${s.action} (${s.owner})`);
  }
  lines.push("");
  lines.push("  ESCALATION:");
  for (const e of playbook.escalation) {
    lines.push(`    • IF ${e.condition} → ${e.escalateTo} (within ${e.timeLimit})`);
  }
  lines.push("");
  lines.push("═══════════════════════════════════════════════════════════════════");
  return lines.join("\n");
}
