/**
 * =============================================================================
 * UX GUARDRAILS — Anti-manipulative UX policies
 * =============================================================================
 *
 * Growth experiments MUST NOT cross ethical lines. This module defines:
 *
 *   DARK PATTERN BLOCKLIST    Known manipulative patterns we will NEVER use
 *   COMPLIANCE RULES          Automated checks for experiment designs
 *   REVIEW PROCESS            Human review gates for sensitive experiments
 *   USER RIGHTS               What users can always do, regardless of experiments
 *   TRANSPARENCY              What we disclose to users about experiments
 *
 * CORE PRINCIPLE:
 *   "Would we be proud to explain this to a user in a blog post?"
 *   If not, don't ship it.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type ViolationSeverity = "blocker" | "warning" | "advisory";

export interface UXGuardrail {
  id: string;
  name: string;
  description: string;
  /** What this guardrail prevents */
  prevents: string;
  /** How to check compliance */
  checkMethod: "automated" | "manual_review" | "both";
  severity: ViolationSeverity;
  /** Category of dark pattern this prevents */
  darkPatternCategory: DarkPatternCategory;
}

export type DarkPatternCategory =
  | "forced_continuity"       // Hard to cancel, hidden auto-renewal
  | "obstruction"             // Making it hard to do something (cancel, downgrade)
  | "sneaking"                // Hidden costs, drip pricing
  | "social_proof_abuse"      // Fake urgency, fabricated social proof
  | "confirmshaming"          // Guilt-tripping users who decline
  | "trick_wording"           // Confusing language to mislead
  | "disguised_ads"           // Ads pretending to be content
  | "bait_and_switch"         // Promising one thing, delivering another
  | "privacy_zuckering"       // Tricking users into sharing data
  | "nagging"                 // Repeated unwanted interruptions
  | "roach_motel";            // Easy to get in, hard to get out

export interface ComplianceCheck {
  guardrailId: string;
  experimentId: string;
  passed: boolean;
  severity: ViolationSeverity;
  message: string;
  recommendation?: string;
}

// =============================================================================
// DARK PATTERN BLOCKLIST
// =============================================================================

export const UX_GUARDRAILS: UXGuardrail[] = [
  // ── Forced Continuity ──────────────────────────────────────────

  {
    id: "easy_cancel",
    name: "Easy Cancellation",
    description: "Cancellation must be achievable in ≤3 clicks from account settings",
    prevents: "Hiding the cancel button or adding unnecessary steps",
    checkMethod: "both",
    severity: "blocker",
    darkPatternCategory: "forced_continuity",
  },
  {
    id: "renewal_transparency",
    name: "Renewal Transparency",
    description: "Auto-renewal terms must be clearly stated before purchase and in confirmation email",
    prevents: "Surprise charges from undisclosed auto-renewal",
    checkMethod: "manual_review",
    severity: "blocker",
    darkPatternCategory: "forced_continuity",
  },
  {
    id: "trial_end_notice",
    name: "Trial End Notice",
    description: "Users must receive email notification ≥48 hours before trial converts to paid",
    prevents: "Unexpected charges when trial ends",
    checkMethod: "automated",
    severity: "blocker",
    darkPatternCategory: "forced_continuity",
  },

  // ── Obstruction ────────────────────────────────────────────────

  {
    id: "no_cancel_maze",
    name: "No Cancellation Maze",
    description: "Cancel flow must not require phone call, chat, or multi-page surveys",
    prevents: "Making cancellation frustrating to reduce churn",
    checkMethod: "manual_review",
    severity: "blocker",
    darkPatternCategory: "obstruction",
  },
  {
    id: "downgrade_accessible",
    name: "Downgrade Always Accessible",
    description: "Users must always be able to downgrade to a lower tier without contacting support",
    prevents: "Locking users into higher tiers",
    checkMethod: "both",
    severity: "blocker",
    darkPatternCategory: "obstruction",
  },
  {
    id: "data_export_easy",
    name: "Data Export Accessibility",
    description: "Users must be able to export their data (tour history, bookmarks) with one click",
    prevents: "Locking users into the platform through data captivity",
    checkMethod: "manual_review",
    severity: "blocker",
    darkPatternCategory: "roach_motel",
  },

  // ── Sneaking ───────────────────────────────────────────────────

  {
    id: "no_hidden_costs",
    name: "No Hidden Costs",
    description: "All costs must be shown before purchase. No additional fees at checkout.",
    prevents: "Surprising users with hidden fees",
    checkMethod: "automated",
    severity: "blocker",
    darkPatternCategory: "sneaking",
  },
  {
    id: "price_display_honest",
    name: "Honest Price Display",
    description: "Prices must include all applicable costs. Annual prices shown as both monthly-equivalent AND total.",
    prevents: "Misleading pricing display",
    checkMethod: "manual_review",
    severity: "blocker",
    darkPatternCategory: "sneaking",
  },

  // ── Social Proof Abuse ─────────────────────────────────────────

  {
    id: "real_social_proof",
    name: "Real Social Proof Only",
    description: "All social proof numbers must be real and verifiable. No fake counters.",
    prevents: "Fabricating social proof to pressure users",
    checkMethod: "both",
    severity: "blocker",
    darkPatternCategory: "social_proof_abuse",
  },
  {
    id: "honest_urgency",
    name: "Honest Urgency",
    description: "Urgency timers must represent real deadlines. No fake scarcity.",
    prevents: "Creating artificial pressure to buy",
    checkMethod: "both",
    severity: "blocker",
    darkPatternCategory: "social_proof_abuse",
  },
  {
    id: "genuine_reviews",
    name: "Genuine Reviews",
    description: "All displayed reviews and ratings must be from real users",
    prevents: "Fake testimonials",
    checkMethod: "manual_review",
    severity: "blocker",
    darkPatternCategory: "social_proof_abuse",
  },

  // ── Confirmshaming ─────────────────────────────────────────────

  {
    id: "no_confirmshaming",
    name: "No Confirmshaming",
    description: "Dismiss/decline options must be neutral. No guilt-tripping language.",
    prevents: "Using shame to manipulate decisions (e.g., 'No, I don't want to save money')",
    checkMethod: "manual_review",
    severity: "blocker",
    darkPatternCategory: "confirmshaming",
  },
  {
    id: "neutral_dismiss",
    name: "Neutral Dismiss Language",
    description: "Paywall dismiss buttons must use neutral language like 'Not now' or 'Maybe later'",
    prevents: "Manipulative dismiss copy",
    checkMethod: "automated",
    severity: "warning",
    darkPatternCategory: "confirmshaming",
  },

  // ── Nagging ────────────────────────────────────────────────────

  {
    id: "paywall_frequency_cap",
    name: "Paywall Frequency Cap",
    description: "Maximum 3 paywall impressions per 24 hours for non-limit triggers",
    prevents: "Annoying users with constant upgrade prompts",
    checkMethod: "automated",
    severity: "warning",
    darkPatternCategory: "nagging",
  },
  {
    id: "first_tour_sacred",
    name: "First Tour is Sacred",
    description: "Never show a paywall during the user's very first tour",
    prevents: "Interrupting the activation experience",
    checkMethod: "automated",
    severity: "blocker",
    darkPatternCategory: "nagging",
  },
  {
    id: "email_frequency_cap",
    name: "Email Frequency Cap",
    description: "Maximum 1 promotional email per week. Unsubscribe in one click.",
    prevents: "Email spam",
    checkMethod: "automated",
    severity: "warning",
    darkPatternCategory: "nagging",
  },

  // ── Trick Wording ──────────────────────────────────────────────

  {
    id: "clear_plan_names",
    name: "Clear Plan Naming",
    description: "Plan names and descriptions must accurately represent what's included",
    prevents: "Misleading feature descriptions",
    checkMethod: "manual_review",
    severity: "warning",
    darkPatternCategory: "trick_wording",
  },
  {
    id: "clear_trial_terms",
    name: "Clear Trial Terms",
    description: "Trial duration, what happens after, and cost must be stated in plain language",
    prevents: "Ambiguous trial terms leading to surprise charges",
    checkMethod: "automated",
    severity: "blocker",
    darkPatternCategory: "trick_wording",
  },

  // ── Privacy ────────────────────────────────────────────────────

  {
    id: "consent_before_experiment",
    name: "Experiment Consent",
    description: "Users can opt out of non-essential experiments via settings",
    prevents: "Running experiments on users without any recourse",
    checkMethod: "manual_review",
    severity: "advisory",
    darkPatternCategory: "privacy_zuckering",
  },
];

// =============================================================================
// USER RIGHTS
// =============================================================================

export interface UserRight {
  id: string;
  name: string;
  description: string;
  /** How this right is enforced */
  enforcement: string;
}

export const USER_RIGHTS: UserRight[] = [
  {
    id: "right_to_cancel",
    name: "Right to Cancel",
    description: "Users can cancel their subscription at any time, taking effect at the end of the billing period",
    enforcement: "Cancel button always visible in account settings. Max 3 clicks.",
  },
  {
    id: "right_to_refund",
    name: "Right to Refund",
    description: "Full refund within 30 days, no questions asked. Prorated refund after 30 days.",
    enforcement: "Refund request button in account settings. Auto-approved within 30 days.",
  },
  {
    id: "right_to_downgrade",
    name: "Right to Downgrade",
    description: "Users can downgrade to any lower tier (including free) at any time",
    enforcement: "Plan change available in billing settings. Takes effect at end of period.",
  },
  {
    id: "right_to_export",
    name: "Right to Data Export",
    description: "Users can export their tour history, bookmarks, and preferences at any time",
    enforcement: "Export button in account settings. JSON/CSV download.",
  },
  {
    id: "right_to_delete",
    name: "Right to Deletion",
    description: "Users can request complete account and data deletion",
    enforcement: "Delete account button in settings. Completed within 30 days per GDPR.",
  },
  {
    id: "right_to_transparency",
    name: "Right to Transparency",
    description: "Users can see what data we collect and how we use it",
    enforcement: "Privacy dashboard in account settings. Clear plain-language explanations.",
  },
  {
    id: "right_to_opt_out",
    name: "Right to Opt Out",
    description: "Users can opt out of promotional communications and non-essential experiments",
    enforcement: "One-click unsubscribe. Experiment opt-out in privacy settings.",
  },
];

// =============================================================================
// COMPLIANCE CHECKER
// =============================================================================

/** Known manipulative dismiss texts (must NOT be used) */
const CONFIRMSHAMING_PHRASES = [
  "no thanks, i don't want to save",
  "no, i prefer to pay more",
  "i don't care about",
  "i hate saving money",
  "no, i'll keep struggling",
  "i don't want a better experience",
];

/** Known manipulative urgency phrases (must be backed by real deadlines) */
const FAKE_URGENCY_PHRASES = [
  "only \\d+ left",
  "selling fast",
  "hurry",
  "almost gone",
  "limited spots",
  "don't miss out",
];

/** Check a paywall's dismiss text for confirmshaming */
export function checkConfirmshaming(dismissText: string): ComplianceCheck {
  const lower = dismissText.toLowerCase();
  const isShaming = CONFIRMSHAMING_PHRASES.some((phrase) => lower.includes(phrase));

  return {
    guardrailId: "no_confirmshaming",
    experimentId: "",
    passed: !isShaming,
    severity: "blocker",
    message: isShaming
      ? `Dismiss text "${dismissText}" contains confirmshaming language`
      : "Dismiss text is neutral",
    recommendation: isShaming
      ? "Use neutral language like 'Not now', 'Maybe later', or 'Skip'"
      : undefined,
  };
}

/** Check urgency text for fake scarcity */
export function checkFakeUrgency(urgencyText: string, hasRealDeadline: boolean): ComplianceCheck {
  const lower = urgencyText.toLowerCase();
  const hasFakeUrgency = FAKE_URGENCY_PHRASES.some((pattern) => new RegExp(pattern, "i").test(lower));

  const passed = !hasFakeUrgency || hasRealDeadline;

  return {
    guardrailId: "honest_urgency",
    experimentId: "",
    passed,
    severity: "blocker",
    message: passed
      ? "Urgency text is honest"
      : `Urgency text "${urgencyText}" uses scarcity language without a real deadline`,
    recommendation: !passed
      ? "Remove urgency language or back it with a real, verifiable deadline"
      : undefined,
  };
}

/** Check paywall frequency against policy */
export function checkPaywallFrequency(viewsToday: number, maxPerDay: number = 3): ComplianceCheck {
  return {
    guardrailId: "paywall_frequency_cap",
    experimentId: "",
    passed: viewsToday <= maxPerDay,
    severity: "warning",
    message: viewsToday <= maxPerDay
      ? `Paywall views today (${viewsToday}) within limit (${maxPerDay})`
      : `Paywall views today (${viewsToday}) exceeds limit (${maxPerDay})`,
  };
}

/** Run all automated compliance checks for a paywall config */
export function runComplianceChecks(config: {
  dismissText: string;
  urgencyText?: string;
  hasRealDeadline?: boolean;
  socialProofCount?: number;
  isRealCount?: boolean;
  isFirstTour?: boolean;
  paywallViewsToday?: number;
}): ComplianceCheck[] {
  const checks: ComplianceCheck[] = [];

  // Confirmshaming
  checks.push(checkConfirmshaming(config.dismissText));

  // Fake urgency
  if (config.urgencyText) {
    checks.push(checkFakeUrgency(config.urgencyText, config.hasRealDeadline ?? false));
  }

  // Social proof honesty
  if (config.socialProofCount !== undefined) {
    checks.push({
      guardrailId: "real_social_proof",
      experimentId: "",
      passed: config.isRealCount ?? false,
      severity: "blocker",
      message: (config.isRealCount ?? false)
        ? "Social proof count is verified as real"
        : "Social proof count must be verified from actual data",
    });
  }

  // First tour sacred
  if (config.isFirstTour) {
    checks.push({
      guardrailId: "first_tour_sacred",
      experimentId: "",
      passed: false,
      severity: "blocker",
      message: "Paywall triggered during user's first tour — BLOCKED",
      recommendation: "Never interrupt the first tour experience",
    });
  }

  // Frequency cap
  if (config.paywallViewsToday !== undefined) {
    checks.push(checkPaywallFrequency(config.paywallViewsToday));
  }

  return checks;
}

/** Check if all compliance checks pass */
export function isCompliant(checks: ComplianceCheck[]): boolean {
  return checks.filter((c) => c.severity === "blocker").every((c) => c.passed);
}

/** Get blocking violations */
export function getBlockingViolations(checks: ComplianceCheck[]): ComplianceCheck[] {
  return checks.filter((c) => !c.passed && c.severity === "blocker");
}
