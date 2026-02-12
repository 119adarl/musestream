/**
 * =============================================================================
 * B2B PARTNERSHIP TIERS — Museum partnership model
 * =============================================================================
 *
 * MuseStream's B2B2C model:
 *
 *   B2B (museums)   → We provide a white-label / co-branded audio tour
 *                      platform that increases visitor engagement, captures
 *                      NPS data, and drives gift-shop/membership conversions.
 *
 *   B2C (visitors)  → Visitors use MuseStream directly (free/plus/pro).
 *                      Museum partnerships unlock exclusive content, premium
 *                      voices, and co-branded experiences.
 *
 * PARTNERSHIP TIERS:
 *
 *   EXPLORE   Free pilot — museum tests MuseStream with ≤3 curated tours.
 *             Goal: prove value before any contract.
 *
 *   GROWTH    Paid tier — museum gets co-branding, analytics dashboard,
 *             custom voice, and visitor data. Revenue share model.
 *
 *   ENTERPRISE Full integration — white-label, API access, dedicated CSM,
 *              custom SLA, ticketing/POS integration, unlimited everything.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type PartnerTierId = "explore" | "growth" | "enterprise";

export interface PartnerTier {
  id: PartnerTierId;
  name: string;
  tagline: string;
  /** Monthly platform fee (cents). 0 = free. -1 = custom pricing. */
  monthlyFeeCents: number;
  /** Display price */
  priceDisplay: string;
  /** Revenue share — % of visitor subscriptions attributed to this museum */
  revenueSharePct: number;
  /** Setup fee (cents). 0 = free. */
  setupFeeCents: number;
  /** Contract duration (months). 0 = no contract. */
  contractMonths: number;
  /** Max curated tours */
  maxTours: number;
  /** Max concurrent visitors with co-branded experience */
  maxConcurrentVisitors: number;
  /** Feature gates */
  features: PartnerFeatures;
  /** SLA tier */
  slaLevel: "best_effort" | "standard" | "premium";
  /** Onboarding playbook type */
  onboardingPlaybook: "self_serve" | "guided" | "white_glove";
  /** Support level */
  supportLevel: "community" | "email" | "dedicated_csm";
  /** Data access level */
  dataAccess: "basic" | "full" | "api";
}

export interface PartnerFeatures {
  /** Co-branded landing page */
  coBranding: boolean;
  /** Custom domain (museum.musestream.app) */
  customDomain: boolean;
  /** Custom voice persona (e.g., museum's own curator voice) */
  customVoice: boolean;
  /** Analytics dashboard for museum staff */
  analyticsDashboard: boolean;
  /** Visitor NPS data shared with museum */
  visitorNPS: boolean;
  /** QR code / signage integration */
  qrIntegration: boolean;
  /** Ticketing/POS integration */
  ticketingIntegration: boolean;
  /** API access for custom integrations */
  apiAccess: boolean;
  /** White-label (remove MuseStream branding) */
  whiteLabel: boolean;
  /** Offline bundle pre-installed on museum WiFi */
  offlineBundles: boolean;
  /** Group tour support */
  groupTours: boolean;
  /** Multi-language tour support */
  multiLanguage: boolean;
  /** Priority tour generation queue */
  priorityGeneration: boolean;
  /** Exhibit rotation notifications */
  exhibitRotation: boolean;
  /** A/B testing of tour content */
  contentExperiments: boolean;
  /** Gift shop integration (in-tour purchase prompts) */
  giftShopIntegration: boolean;
  /** Membership drive (in-tour membership CTA) */
  membershipDrive: boolean;
}

// =============================================================================
// TIER DEFINITIONS
// =============================================================================

export const PARTNER_TIERS: Record<PartnerTierId, PartnerTier> = {
  explore: {
    id: "explore",
    name: "Explore",
    tagline: "Try MuseStream risk-free",
    monthlyFeeCents: 0,
    priceDisplay: "Free",
    revenueSharePct: 0,
    setupFeeCents: 0,
    contractMonths: 0,
    maxTours: 3,
    maxConcurrentVisitors: 100,
    slaLevel: "best_effort",
    onboardingPlaybook: "self_serve",
    supportLevel: "community",
    dataAccess: "basic",
    features: {
      coBranding: false,
      customDomain: false,
      customVoice: false,
      analyticsDashboard: false,
      visitorNPS: false,
      qrIntegration: true,
      ticketingIntegration: false,
      apiAccess: false,
      whiteLabel: false,
      offlineBundles: false,
      groupTours: false,
      multiLanguage: true,
      priorityGeneration: false,
      exhibitRotation: false,
      contentExperiments: false,
      giftShopIntegration: false,
      membershipDrive: false,
    },
  },

  growth: {
    id: "growth",
    name: "Growth",
    tagline: "Engage every visitor",
    monthlyFeeCents: 49900, // $499/month
    priceDisplay: "$499/mo",
    revenueSharePct: 15,
    setupFeeCents: 99900, // $999 one-time
    contractMonths: 12,
    maxTours: 25,
    maxConcurrentVisitors: 1000,
    slaLevel: "standard",
    onboardingPlaybook: "guided",
    supportLevel: "email",
    dataAccess: "full",
    features: {
      coBranding: true,
      customDomain: true,
      customVoice: true,
      analyticsDashboard: true,
      visitorNPS: true,
      qrIntegration: true,
      ticketingIntegration: false,
      apiAccess: false,
      whiteLabel: false,
      offlineBundles: true,
      groupTours: true,
      multiLanguage: true,
      priorityGeneration: true,
      exhibitRotation: true,
      contentExperiments: false,
      giftShopIntegration: true,
      membershipDrive: true,
    },
  },

  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    tagline: "Your museum, your platform",
    monthlyFeeCents: -1, // Custom pricing
    priceDisplay: "Custom",
    revenueSharePct: 20,
    setupFeeCents: -1,
    contractMonths: 24,
    maxTours: -1, // Unlimited
    maxConcurrentVisitors: -1,
    slaLevel: "premium",
    onboardingPlaybook: "white_glove",
    supportLevel: "dedicated_csm",
    dataAccess: "api",
    features: {
      coBranding: true,
      customDomain: true,
      customVoice: true,
      analyticsDashboard: true,
      visitorNPS: true,
      qrIntegration: true,
      ticketingIntegration: true,
      apiAccess: true,
      whiteLabel: true,
      offlineBundles: true,
      groupTours: true,
      multiLanguage: true,
      priorityGeneration: true,
      exhibitRotation: true,
      contentExperiments: true,
      giftShopIntegration: true,
      membershipDrive: true,
    },
  },
};

export const PARTNER_TIER_LIST: PartnerTier[] = [
  PARTNER_TIERS.explore,
  PARTNER_TIERS.growth,
  PARTNER_TIERS.enterprise,
];

// =============================================================================
// HELPERS
// =============================================================================

export function getPartnerTier(id: PartnerTierId): PartnerTier {
  return PARTNER_TIERS[id];
}

export function isPartnerUpgrade(from: PartnerTierId, to: PartnerTierId): boolean {
  const rank: Record<PartnerTierId, number> = { explore: 0, growth: 1, enterprise: 2 };
  return rank[to] > rank[from];
}

export function hasFeature(tierId: PartnerTierId, feature: keyof PartnerFeatures): boolean {
  return PARTNER_TIERS[tierId].features[feature];
}

/** Estimate annual contract value for a Growth/Enterprise partner */
export function estimateACV(tierId: PartnerTierId, annualVisitors: number): {
  platformFee: number;
  estimatedRevenueShare: number;
  totalACV: number;
} {
  const tier = PARTNER_TIERS[tierId];
  const monthlyFee = tier.monthlyFeeCents > 0 ? tier.monthlyFeeCents : 0;
  const platformFee = monthlyFee * 12;

  // Assume 5% of visitors convert to paid B2C ($4.99 avg), museum gets revenue share
  const estimatedPaidVisitors = annualVisitors * 0.05;
  const avgRevPerPaidVisitor = 499; // $4.99 in cents
  const estimatedRevenueShare = Math.round(
    estimatedPaidVisitors * avgRevPerPaidVisitor * (tier.revenueSharePct / 100),
  );

  return {
    platformFee,
    estimatedRevenueShare,
    totalACV: platformFee + estimatedRevenueShare,
  };
}
