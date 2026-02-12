/**
 * =============================================================================
 * COMPETITOR MATRIX — Features, pricing, partnerships, retention, quality gaps
 * =============================================================================
 *
 * Extends competitive-intel with STRATEGIC assessment: not just what
 * competitors DO, but where they WIN, where they're WEAK, and where
 * MuseStream has structural advantage.
 *
 * ASSESSMENT DIMENSIONS:
 *   1. Feature depth       — Beyond feature presence, how GOOD is it?
 *   2. Pricing position    — Where each player sits on price/value curve
 *   3. Partnership density — Museum count, exclusivity, tier
 *   4. Retention mechanics — What brings users back? Structural or incidental?
 *   5. Quality gaps        — Where competitor users complain most
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type StrategicCompetitorId =
  | "bloomberg_connects"
  | "smartguide"
  | "google_arts_culture"
  | "vox_city"
  | "izi_travel"
  | "acoustiguide"
  | "guide_id"
  | "detour"
  | "cuseum";

export type ThreatLevel = "existential" | "high" | "moderate" | "low" | "negligible";
export type CompetitorArchetype = "platform_giant" | "funded_startup" | "legacy_incumbent" | "niche_player" | "acqui_hire";
export type PricingPosition = "free" | "low" | "mid" | "premium" | "enterprise";

export interface CompetitorAssessment {
  id: StrategicCompetitorId;
  name: string;
  archetype: CompetitorArchetype;
  /** Overall threat to MuseStream */
  threatLevel: ThreatLevel;
  threatRationale: string;

  // ── Feature Assessment ────────────────────────────────────
  /** Weighted feature score from competitive-intel (0-100) */
  featureScore: number;
  /** Features where they beat us */
  featureAdvantages: string[];
  /** Features where we beat them */
  featureDisadvantages: string[];
  /** Their most differentiated capability */
  primaryDifferentiator: string;

  // ── Pricing ───────────────────────────────────────────────
  pricingPosition: PricingPosition;
  b2cPricing: string;
  b2bPricing: string;
  pricingThreat: string;

  // ── Partnerships ──────────────────────────────────────────
  estimatedMuseumPartners: number;
  topPartners: string[];
  partnershipModel: string;
  exclusivityRisk: boolean;

  // ── Retention Mechanics ───────────────────────────────────
  retentionLoops: RetentionLoop[];
  estimatedD30Retention: number;
  retentionStrength: "strong" | "moderate" | "weak";

  // ── Quality Gaps (their weaknesses) ───────────────────────
  qualityGaps: QualityGap[];
  /** App store rating (iOS, approximate) */
  appStoreRating: number;
  /** Key user complaints from reviews */
  topComplaints: string[];
}

export interface RetentionLoop {
  name: string;
  type: "content" | "social" | "progress" | "notification" | "habit" | "switching_cost";
  strength: "strong" | "moderate" | "weak";
  description: string;
}

export interface QualityGap {
  area: string;
  severity: "critical" | "significant" | "minor";
  description: string;
  /** Can MuseStream exploit this gap? */
  exploitable: boolean;
  exploitStrategy?: string;
}

// =============================================================================
// COMPETITOR ASSESSMENTS
// =============================================================================

export const COMPETITOR_ASSESSMENTS: CompetitorAssessment[] = [
  // ── Bloomberg Connects ────────────────────────────────────
  {
    id: "bloomberg_connects",
    name: "Bloomberg Connects",
    archetype: "platform_giant",
    threatLevel: "high",
    threatRationale: "Free product backed by deep philanthropy pockets. 200+ institutions. Zero price makes competing for museum adoption harder — but their one-size-fits-all approach creates quality openings.",

    featureScore: 42,
    featureAdvantages: ["Indoor BLE beacon positioning (full)", "Massive museum network (200+)", "Zero cost to museums"],
    featureDisadvantages: ["No adaptive personalization", "No conversational Q&A", "No group tours", "No narrator selection"],
    primaryDifferentiator: "Free, large museum network with Bloomberg brand trust",

    pricingPosition: "free",
    b2cPricing: "Free (all features)",
    b2bPricing: "Free to museums (philanthropy-funded)",
    pricingThreat: "Impossible to undercut on price. Must win on quality and personalization.",

    estimatedMuseumPartners: 200,
    topPartners: ["MoMA", "The Shed", "National Gallery London", "Louvre Abu Dhabi"],
    partnershipModel: "Museum applies → Bloomberg reviews → onboarding (3-6 months)",
    exclusivityRisk: false,

    retentionLoops: [
      { name: "Museum visit trigger", type: "habit", strength: "moderate", description: "App used situationally when visiting a Bloomberg museum" },
      { name: "Multi-museum content", type: "content", strength: "moderate", description: "200+ museums provide breadth across visits" },
    ],
    estimatedD30Retention: 8,
    retentionStrength: "weak",

    qualityGaps: [
      { area: "Narration quality", severity: "significant", description: "Generic pre-recorded content, no personalization for knowledge level or interests", exploitable: true, exploitStrategy: "Position adaptive AI narration as 'the tour that knows YOU'" },
      { area: "Engagement depth", severity: "critical", description: "Static linear tours with no interactivity beyond play/pause", exploitable: true, exploitStrategy: "Real-time Q&A and conversational exploration" },
      { area: "Family experience", severity: "significant", description: "No family-specific mode, content skews adult/scholarly", exploitable: true, exploitStrategy: "Family mode with age-adaptive narration and gamification" },
      { area: "Offline reliability", severity: "minor", description: "Partial offline — some content requires connectivity", exploitable: true, exploitStrategy: "Full offline mode with pre-downloaded tours" },
    ],
    appStoreRating: 4.2,
    topComplaints: ["Boring narration", "App crashes", "Content too academic", "Poor offline mode"],
  },

  // ── SmartGuide ────────────────────────────────────────────
  {
    id: "smartguide",
    name: "SmartGuide",
    archetype: "funded_startup",
    threatLevel: "moderate",
    threatRationale: "Strong on city tours and GPS-triggered content. Good language coverage. But weak on museum-specific depth and AI-powered personalization.",

    featureScore: 38,
    featureAdvantages: ["40+ language auto-translation", "GPS-triggered audio", "Full offline"],
    featureDisadvantages: ["No Q&A", "No group sync", "No adaptive personalization", "No neural TTS"],
    primaryDifferentiator: "Breadth of city/outdoor tours with GPS triggering",

    pricingPosition: "low",
    b2cPricing: "Free tier + Premium ($3.99/month)",
    b2bPricing: "SaaS: $200-500/month per attraction",
    pricingThreat: "Low price but low quality — not a serious threat in premium segment",

    estimatedMuseumPartners: 50,
    topPartners: ["Prague Castle", "Schönbrunn Palace", "Various city tourism boards"],
    partnershipModel: "Self-serve CMS for content creators",
    exclusivityRisk: false,

    retentionLoops: [
      { name: "City collection", type: "content", strength: "moderate", description: "Travelers use across multiple cities" },
      { name: "Creator ecosystem", type: "content", strength: "weak", description: "User-generated guides add long-tail content" },
    ],
    estimatedD30Retention: 6,
    retentionStrength: "weak",

    qualityGaps: [
      { area: "Content quality", severity: "critical", description: "Auto-translated content often unnatural; user-generated content inconsistent", exploitable: true, exploitStrategy: "Position AI-curated + human-reviewed quality as premium" },
      { area: "Museum depth", severity: "significant", description: "Focuses on city/outdoor; museum content is shallow", exploitable: true, exploitStrategy: "Own the museum vertical with deep artwork-level narration" },
    ],
    appStoreRating: 4.0,
    topComplaints: ["Translation quality", "Limited museum content", "GPS inaccurate indoors"],
  },

  // ── Google Arts & Culture ─────────────────────────────────
  {
    id: "google_arts_culture",
    name: "Google Arts & Culture",
    archetype: "platform_giant",
    threatLevel: "existential",
    threatRationale: "Infinite resources, 2000+ institutions, superb technology. Currently focused on virtual/remote experience — if they pivot to in-person audio tours, it's a major threat. Our moat: they optimize for scale/breadth, we optimize for depth/personalization.",

    featureScore: 40,
    featureAdvantages: ["Massive institutional coverage (2000+)", "AI-powered art recognition", "Virtual tours (remote)", "Google brand and distribution"],
    featureDisadvantages: ["No in-person audio tours", "No real-time Q&A", "No group sync", "No offline tours", "No neural TTS narration"],
    primaryDifferentiator: "Scale, virtual access, and Google's AI/ML capabilities",

    pricingPosition: "free",
    b2cPricing: "Free",
    b2bPricing: "Free (Google subsidized)",
    pricingThreat: "If Google adds audio tours, free + distribution = existential. Mitigate by building moats NOW.",

    estimatedMuseumPartners: 2000,
    topPartners: ["The Met", "Uffizi Gallery", "Musée d'Orsay", "British Museum", "Rijksmuseum"],
    partnershipModel: "Institution digitizes collection → Google hosts + indexes",
    exclusivityRisk: false,

    retentionLoops: [
      { name: "Virtual exploration", type: "content", strength: "strong", description: "Users browse art from home — massive content library" },
      { name: "AI features (art selfie)", type: "habit", strength: "moderate", description: "Viral features drive periodic re-engagement" },
    ],
    estimatedD30Retention: 12,
    retentionStrength: "moderate",

    qualityGaps: [
      { area: "In-person tour experience", severity: "critical", description: "Optimized for virtual/remote — not an in-museum companion", exploitable: true, exploitStrategy: "Own the in-museum moment. Google is remote; MuseStream is on-the-ground." },
      { area: "Personalization", severity: "significant", description: "One-size-fits-all content presentation", exploitable: true, exploitStrategy: "Audience modes (family, expert, accessibility) and adaptive pacing" },
      { area: "Audio narration", severity: "critical", description: "No guided audio tour capability for in-person visits", exploitable: true, exploitStrategy: "Voice-first experience is our core — lean into it" },
    ],
    appStoreRating: 4.5,
    topComplaints: ["Not useful at actual museums", "No audio guide", "App is slow/large"],
  },

  // ── Vox City ──────────────────────────────────────────────
  {
    id: "vox_city",
    name: "Vox City",
    archetype: "legacy_incumbent",
    threatLevel: "moderate",
    threatRationale: "Strong in city sightseeing tours with physical hardware distribution. Weak on technology and museum depth. Threat mainly in markets where they have hardware partnerships.",

    featureScore: 28,
    featureAdvantages: ["Full offline tours", "Physical distribution (tourism desks)"],
    featureDisadvantages: ["No AI features", "No personalization", "No group sync", "No Q&A", "No neural TTS"],
    primaryDifferentiator: "Physical distribution channel through tourism kiosks",

    pricingPosition: "mid",
    b2cPricing: "$9.99-24.99 per city/museum",
    b2bPricing: "Revenue share with tourism operators",
    pricingThreat: "Per-city pricing limits multi-city usage. MuseStream subscription model is more compelling.",

    estimatedMuseumPartners: 30,
    topPartners: ["Big Bus Tours (partnership)", "City sightseeing operators"],
    partnershipModel: "Tourism operator partnerships (hardware + app)",
    exclusivityRisk: false,

    retentionLoops: [
      { name: "Travel planning", type: "habit", strength: "weak", description: "Used per-trip, rarely between trips" },
    ],
    estimatedD30Retention: 3,
    retentionStrength: "weak",

    qualityGaps: [
      { area: "Technology", severity: "critical", description: "Legacy tech stack, no AI, no personalization", exploitable: true, exploitStrategy: "Any AI feature outperforms them" },
      { area: "Content freshness", severity: "significant", description: "Static, pre-written content that rarely updates", exploitable: true, exploitStrategy: "AI-generated content stays current with exhibitions" },
    ],
    appStoreRating: 3.8,
    topComplaints: ["Outdated content", "Poor audio quality", "Expensive for what you get"],
  },

  // ── izi.TRAVEL ────────────────────────────────────────────
  {
    id: "izi_travel",
    name: "izi.TRAVEL",
    archetype: "funded_startup",
    threatLevel: "moderate",
    threatRationale: "15,000+ guides via UGC model gives massive content breadth. But quality is wildly inconsistent. Threat if they add AI quality layer on top of their content corpus.",

    featureScore: 35,
    featureAdvantages: ["15,000+ guides (UGC breadth)", "Full offline", "40+ languages"],
    featureDisadvantages: ["No AI personalization", "No Q&A", "No group sync", "No neural TTS"],
    primaryDifferentiator: "Massive UGC content library — long tail of niche guides",

    pricingPosition: "low",
    b2cPricing: "Free tier + $2.99/month premium",
    b2bPricing: "SaaS $100-300/month for CMS access",
    pricingThreat: "Low-end competitor. MuseStream competes on quality, not price.",

    estimatedMuseumPartners: 150,
    topPartners: ["Hundreds of small/mid museums via self-serve CMS"],
    partnershipModel: "Self-serve: anyone can upload content",
    exclusivityRisk: false,

    retentionLoops: [
      { name: "Content breadth", type: "content", strength: "moderate", description: "Massive catalog covers niche interests" },
      { name: "Creator tools", type: "switching_cost", strength: "weak", description: "Museums invested in content creation stay" },
    ],
    estimatedD30Retention: 5,
    retentionStrength: "weak",

    qualityGaps: [
      { area: "Quality consistency", severity: "critical", description: "UGC quality ranges from excellent to terrible. No moderation.", exploitable: true, exploitStrategy: "AI quality gates ensure every MuseStream tour meets a minimum bar" },
      { area: "Narration quality", severity: "significant", description: "Text-to-speech is robotic, human recordings vary wildly", exploitable: true, exploitStrategy: "Neural TTS with character selection sets new quality standard" },
    ],
    appStoreRating: 4.1,
    topComplaints: ["Inconsistent guide quality", "Robotic TTS voice", "Outdated content", "Ads in free tier"],
  },

  // ── Acoustiguide ──────────────────────────────────────────
  {
    id: "acoustiguide",
    name: "Acoustiguide",
    archetype: "legacy_incumbent",
    threatLevel: "high",
    threatRationale: "Founded 1957. Deep enterprise relationships with world's top museums. Hardware + software. Slow to innovate but enormous switching costs. Threat: museums already locked into multi-year contracts.",

    featureScore: 34,
    featureAdvantages: ["Hardware devices (dedicated audio guides)", "Full BLE beacon integration", "Celebrity narrator recordings", "Enterprise contracts with top museums"],
    featureDisadvantages: ["No AI at all", "No personalization", "No group sync", "No Q&A", "No mobile-first experience"],
    primaryDifferentiator: "Enterprise trust and hardware distribution in top museums",

    pricingPosition: "enterprise",
    b2cPricing: "$5-10 per device rental at museum",
    b2bPricing: "$50K-500K/year enterprise contracts",
    pricingThreat: "Enterprise pricing creates high switching costs. Museums need strong reason to change.",

    estimatedMuseumPartners: 100,
    topPartners: ["Guggenheim", "Whitney", "National Gallery of Art", "Vatican Museums"],
    partnershipModel: "Multi-year enterprise contracts with dedicated account managers",
    exclusivityRisk: true,

    retentionLoops: [
      { name: "Museum-provided", type: "switching_cost", strength: "strong", description: "Museums rent Acoustiguide devices — visitor has no choice" },
      { name: "Brand familiarity", type: "habit", strength: "moderate", description: "Visitors recognize the brand at museums globally" },
    ],
    estimatedD30Retention: 2,
    retentionStrength: "weak",

    qualityGaps: [
      { area: "Technology modernization", severity: "critical", description: "Still relies on dedicated hardware devices in 2026", exploitable: true, exploitStrategy: "BYOD (bring your own device) is the future. Position MuseStream as the modern alternative." },
      { area: "Personalization", severity: "critical", description: "Same narration for everyone, no audience adaptation", exploitable: true, exploitStrategy: "Audience modes (family, expert, accessibility) are impossible on hardware" },
      { area: "Cost to museum", severity: "significant", description: "Enterprise pricing ($50-500K/year) prices out smaller museums", exploitable: true, exploitStrategy: "Freemium B2B model captures museums Acoustiguide ignores" },
    ],
    appStoreRating: 3.5,
    topComplaints: ["Expensive rentals", "Battery dies mid-tour", "No language choice", "Outdated content"],
  },

  // ── GuideID ───────────────────────────────────────────────
  {
    id: "guide_id",
    name: "GuideID",
    archetype: "niche_player",
    threatLevel: "low",
    threatRationale: "Small B2B player focused on mid-size museums. Good CMS and beacon integration but limited consumer product. Niche threat in UK heritage sector.",

    featureScore: 25,
    featureAdvantages: ["Strong CMS for museums", "Full BLE beacon integration"],
    featureDisadvantages: ["No AI", "No personalization", "No group sync", "No consumer brand"],
    primaryDifferentiator: "White-label CMS for mid-size museums",

    pricingPosition: "mid",
    b2cPricing: "Free (museum-funded)",
    b2bPricing: "£500-2000/month SaaS",
    pricingThreat: "Competes for mid-size B2B contracts. Low consumer threat.",

    estimatedMuseumPartners: 40,
    topPartners: ["Various UK heritage sites", "Imperial War Museum (partial)"],
    partnershipModel: "B2B SaaS with onboarding support",
    exclusivityRisk: false,

    retentionLoops: [
      { name: "Museum-provided", type: "switching_cost", strength: "moderate", description: "Museum chooses the platform, visitor follows" },
    ],
    estimatedD30Retention: 2,
    retentionStrength: "weak",

    qualityGaps: [
      { area: "Consumer experience", severity: "significant", description: "White-label approach means no consumer brand or retention", exploitable: true, exploitStrategy: "Build consumer brand that visitors seek out, regardless of museum's tech provider" },
    ],
    appStoreRating: 3.6,
    topComplaints: ["Clunky interface", "Limited language support", "Niche content"],
  },

  // ── Detour ────────────────────────────────────────────────
  {
    id: "detour",
    name: "Detour (Bose)",
    archetype: "acqui_hire",
    threatLevel: "low",
    threatRationale: "Absorbed into Bose AR. Cinematic quality was industry-best but platform is inactive. Threat only if Bose relaunches with hardware integration.",

    featureScore: 30,
    featureAdvantages: ["Cinematic production quality (pre-acquisition)", "Bose hardware integration potential"],
    featureDisadvantages: ["Platform inactive", "No museum focus", "No AI", "No personalization"],
    primaryDifferentiator: "Production quality (historical — now inactive)",

    pricingPosition: "mid",
    b2cPricing: "$4.99-9.99 per tour (historical)",
    b2bPricing: "N/A (inactive)",
    pricingThreat: "None currently. Watch for Bose relaunch.",

    estimatedMuseumPartners: 0,
    topPartners: [],
    partnershipModel: "Historical: city-based tours",
    exclusivityRisk: false,

    retentionLoops: [],
    estimatedD30Retention: 0,
    retentionStrength: "weak",

    qualityGaps: [
      { area: "Availability", severity: "critical", description: "Platform is inactive/sunset", exploitable: false },
    ],
    appStoreRating: 4.3,
    topComplaints: ["App no longer updated", "Content removed"],
  },

  // ── Cuseum ────────────────────────────────────────────────
  {
    id: "cuseum",
    name: "Cuseum",
    archetype: "niche_player",
    threatLevel: "low",
    threatRationale: "Museum membership/engagement SaaS. No audio tours. Threat only if they add tour functionality on top of existing museum relationships.",

    featureScore: 18,
    featureAdvantages: ["Museum membership management", "AR exhibits", "Strong B2B relationships"],
    featureDisadvantages: ["No audio tours at all", "No AI", "No consumer product"],
    primaryDifferentiator: "Museum membership and digital engagement platform (not tours)",

    pricingPosition: "enterprise",
    b2cPricing: "N/A (B2B only)",
    b2bPricing: "$1000-5000/month SaaS",
    pricingThreat: "Could become a channel partner rather than competitor. Explore integration.",

    estimatedMuseumPartners: 80,
    topPartners: ["Peabody Essex Museum", "Crystal Bridges", "Various mid-size US museums"],
    partnershipModel: "B2B SaaS for museum operations",
    exclusivityRisk: false,

    retentionLoops: [
      { name: "Membership", type: "switching_cost", strength: "moderate", description: "Museums use for membership management — hard to switch" },
    ],
    estimatedD30Retention: 0,
    retentionStrength: "weak",

    qualityGaps: [
      { area: "Tour experience", severity: "critical", description: "No audio tour product at all", exploitable: false },
    ],
    appStoreRating: 3.2,
    topComplaints: ["Membership card issues", "Limited features"],
  },
];

// =============================================================================
// COMPETITIVE POSITIONING MAP
// =============================================================================

export interface PositioningAxis {
  name: string;
  description: string;
  museStreamPosition: number; // 0-100
}

export const POSITIONING_AXES: PositioningAxis[] = [
  { name: "Narration Quality", description: "AI narration with neural TTS and personalization", museStreamPosition: 95 },
  { name: "Personalization Depth", description: "Audience modes, adaptive pacing, interest matching", museStreamPosition: 92 },
  { name: "Museum Partnerships", description: "Number and tier of museum partners", museStreamPosition: 25 },
  { name: "Content Breadth", description: "Total museums/attractions covered", museStreamPosition: 15 },
  { name: "Price Competitiveness", description: "Value for money relative to alternatives", museStreamPosition: 70 },
  { name: "Offline Reliability", description: "Works without connectivity in museums", museStreamPosition: 85 },
  { name: "Accessibility", description: "WCAG compliance, screen reader, audio descriptions", museStreamPosition: 90 },
  { name: "Family Experience", description: "Dedicated family/kids modes and content", museStreamPosition: 88 },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get a competitor assessment by ID */
export function getAssessment(id: StrategicCompetitorId): CompetitorAssessment | undefined {
  return COMPETITOR_ASSESSMENTS.find((c) => c.id === id);
}

/** Get competitors by threat level */
export function getByThreatLevel(level: ThreatLevel): CompetitorAssessment[] {
  return COMPETITOR_ASSESSMENTS.filter((c) => c.threatLevel === level);
}

/** Get competitors by archetype */
export function getByArchetype(archetype: CompetitorArchetype): CompetitorAssessment[] {
  return COMPETITOR_ASSESSMENTS.filter((c) => c.archetype === archetype);
}

/** Get all exploitable quality gaps across all competitors */
export function getAllExploitableGaps(): Array<{ competitor: string; gap: QualityGap }> {
  const gaps: Array<{ competitor: string; gap: QualityGap }> = [];
  for (const c of COMPETITOR_ASSESSMENTS) {
    for (const g of c.qualityGaps) {
      if (g.exploitable) gaps.push({ competitor: c.name, gap: g });
    }
  }
  return gaps.sort((a, b) => {
    const severityOrder = { critical: 0, significant: 1, minor: 2 };
    return severityOrder[a.gap.severity] - severityOrder[b.gap.severity];
  });
}

/** Rank competitors by overall threat */
export function rankByThreat(): CompetitorAssessment[] {
  const order: Record<ThreatLevel, number> = { existential: 0, high: 1, moderate: 2, low: 3, negligible: 4 };
  return [...COMPETITOR_ASSESSMENTS].sort((a, b) => order[a.threatLevel] - order[b.threatLevel]);
}

/** Find competitors with exclusivity risk */
export function getExclusivityRisks(): CompetitorAssessment[] {
  return COMPETITOR_ASSESSMENTS.filter((c) => c.exclusivityRisk);
}

/** Total estimated museum partners across all competitors (de-duplicated estimate) */
export function estimateTotalCompetitorMuseums(): number {
  // Google double-counts virtual-only; adjust down by 40%
  const raw = COMPETITOR_ASSESSMENTS.reduce((sum, c) => sum + c.estimatedMuseumPartners, 0);
  return Math.round(raw * 0.7); // rough de-dup
}
