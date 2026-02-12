/**
 * =============================================================================
 * MUST-WIN BATTLEGROUNDS — Where MuseStream must be clearly best
 * =============================================================================
 *
 * A "battleground" is a product dimension where:
 *   1. Users make buying/switching decisions based on it
 *   2. At least one competitor is strong (or could become strong)
 *   3. MuseStream has either a lead to defend or a gap to close
 *
 * BATTLEGROUND SELECTION CRITERIA:
 *   - High impact on conversion (free → paid)
 *   - High impact on retention (D30+)
 *   - Defensible once won (not trivially copied)
 *   - Addressable with current team/resources in 12 months
 *
 * We identify 5 "must-win" battlegrounds and define what "winning" looks like
 * in each, with investment requirements and competitive positioning.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type BattlegroundId = "trust_factuality" | "family_mode" | "group_tours" | "accessibility" | "offline_resilience";
export type BattlegroundStatus = "leading" | "parity" | "behind" | "no_competition";
export type InvestmentLevel = "low" | "medium" | "high" | "very_high";

export interface Battleground {
  id: BattlegroundId;
  name: string;
  /** Why this battleground matters strategically */
  rationale: string;
  /** Current competitive position */
  currentStatus: BattlegroundStatus;
  /** What "winning" looks like (measurable) */
  winCondition: WinCondition;
  /** Key competitors in this battleground */
  competitors: BattlegroundCompetitor[];
  /** Investment required */
  investment: BattlegroundInvestment;
  /** Specific initiatives to win */
  initiatives: BattlegroundInitiative[];
  /** Risks if we lose this battleground */
  lossConsequences: string[];
  /** Metrics to track progress */
  trackingMetrics: BattlegroundMetric[];
}

export interface WinCondition {
  definition: string;
  measurableTarget: string;
  timeframe: string;
  /** How we'll know we've won */
  evidenceOfWinning: string[];
}

export interface BattlegroundCompetitor {
  name: string;
  currentCapability: string;
  likelyNextMove: string;
  /** How far ahead/behind are they? (months) */
  gapMonths: number;
}

export interface BattlegroundInvestment {
  level: InvestmentLevel;
  estimatedEngWeeks: number;
  keyHires?: string[];
  externalCosts?: string;
  roiHorizon: string;
}

export interface BattlegroundInitiative {
  id: string;
  name: string;
  description: string;
  phase: "0-90d" | "3-6m" | "6-12m" | "12-18m";
  impact: "high" | "medium" | "low";
  effort: "small" | "medium" | "large";
  dependencies: string[];
}

export interface BattlegroundMetric {
  name: string;
  current: number | string;
  target: number | string;
  timeframe: string;
}

// =============================================================================
// BATTLEGROUND DEFINITIONS
// =============================================================================

export const BATTLEGROUNDS: Battleground[] = [
  // ══════════════════════════════════════════════════════════════
  // 1. TRUST & FACTUALITY
  // ══════════════════════════════════════════════════════════════
  {
    id: "trust_factuality",
    name: "Trust & Factuality",
    rationale: "Museums and visitors must TRUST our AI narration is factually correct. A single viral hallucination could destroy credibility with museum partners. This is the #1 concern from museum directors in sales conversations. Bloomberg Connects avoids this by using museum-written content — we must prove AI can be equally trustworthy.",
    currentStatus: "leading",
    winCondition: {
      definition: "MuseStream is recognized as the most factually reliable AI tour provider — cited by museum professionals as meeting curatorial standards",
      measurableTarget: "Factuality score > 95% on eval suite; zero P1 factuality incidents in production per quarter; 3+ museum endorsements",
      timeframe: "12 months",
      evidenceOfWinning: [
        "Museum partners publicly endorse MuseStream's accuracy",
        "No factuality-related churn from museum partners",
        "Industry press covers our provenance system positively",
        "Competitor reviews cite factuality issues while ours don't",
      ],
    },
    competitors: [
      { name: "Bloomberg Connects", currentCapability: "Human-written content (high trust, low scale)", likelyNextMove: "Add AI with conservative guardrails", gapMonths: -6 },
      { name: "Google Arts & Culture", currentCapability: "Curated museum data (no narration)", likelyNextMove: "Gemini-powered narration with source attribution", gapMonths: 3 },
    ],
    investment: {
      level: "high",
      estimatedEngWeeks: 40,
      keyHires: ["ML engineer (factuality)", "Curatorial advisor (part-time)"],
      externalCosts: "Eval dataset curation: $20K",
      roiHorizon: "6 months (partner conversion uplift)",
    },
    initiatives: [
      { id: "tf_provenance_v2", name: "Provenance Engine V2", description: "Every factual claim links to a verifiable museum/scholarly source. Visible to curators in partner dashboard.", phase: "0-90d", impact: "high", effort: "large", dependencies: ["narration-quality"] },
      { id: "tf_curator_review", name: "Curator Review Workflow", description: "Museum curators can flag, annotate, and approve AI-generated content before publication", phase: "0-90d", impact: "high", effort: "medium", dependencies: ["b2b-os"] },
      { id: "tf_hallucination_shield", name: "Hallucination Detection Shield", description: "Real-time confidence scoring; uncertain claims are softened with hedging language or omitted", phase: "3-6m", impact: "high", effort: "large", dependencies: ["narration-quality", "evals"] },
      { id: "tf_trust_badge", name: "Museum-Verified Trust Badge", description: "Visible badge on tours that passed curator review — builds user trust", phase: "3-6m", impact: "medium", effort: "small", dependencies: ["tf_curator_review"] },
    ],
    lossConsequences: [
      "Museum partners refuse to recommend MuseStream to visitors",
      "Viral 'AI says wrong things about art' press kills brand",
      "Competitors position as 'reliable human content vs unreliable AI'",
    ],
    trackingMetrics: [
      { name: "Factuality eval score", current: "89%", target: "96%", timeframe: "12 months" },
      { name: "P1 factuality incidents", current: "2/quarter", target: "0/quarter", timeframe: "6 months" },
      { name: "Curator approval rate", current: "N/A", target: ">90%", timeframe: "6 months" },
      { name: "Partner trust NPS", current: 35, target: 55, timeframe: "12 months" },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // 2. FAMILY MODE
  // ══════════════════════════════════════════════════════════════
  {
    id: "family_mode",
    name: "Family Mode Experience",
    rationale: "Families are 35-40% of museum visitors and the most underserved segment. No competitor offers a dedicated family experience. Winning here unlocks a massive market segment, drives word-of-mouth, and creates a retention loop (kids ask to come back). Family mode is also the strongest emotional differentiator vs. Bloomberg's academic tone.",
    currentStatus: "leading",
    winCondition: {
      definition: "MuseStream is the app parents instinctively reach for when visiting museums with kids — rated 'best family museum app' in parenting publications",
      measurableTarget: "Family mode is 30%+ of all tours; family NPS > 65; 2+ parenting media features",
      timeframe: "12 months",
      evidenceOfWinning: [
        "Family mode completion rate > 75% (higher than adult)",
        "Museum partners specifically promote family mode to visitors",
        "Organic mentions in parenting blogs and social media",
        "Family cohort D30 retention > 15%",
      ],
    },
    competitors: [
      { name: "Bloomberg Connects", currentCapability: "No family mode (content is adult-focused)", likelyNextMove: "Unlikely to add — philanthropic focus is on cultural access, not entertainment", gapMonths: -18 },
      { name: "Google Arts & Culture", currentCapability: "Some kid-friendly virtual features", likelyNextMove: "Could add gamified in-app features (not tours)", gapMonths: -12 },
    ],
    investment: {
      level: "medium",
      estimatedEngWeeks: 24,
      keyHires: ["Children's content specialist (contract)"],
      externalCosts: "Family user research: $10K",
      roiHorizon: "3 months (new user segment)",
    },
    initiatives: [
      { id: "fm_age_adaptive", name: "Age-Adaptive Narration", description: "Narration adjusts vocabulary, length, and tone based on child age range (5-7, 8-11, 12-15)", phase: "0-90d", impact: "high", effort: "medium", dependencies: ["narration-quality"] },
      { id: "fm_scavenger_hunts", name: "Museum Scavenger Hunts", description: "Interactive challenges tied to artworks — 'Find the hidden animal in this painting'", phase: "3-6m", impact: "high", effort: "medium", dependencies: [] },
      { id: "fm_family_sync", name: "Family Group Sync", description: "Parents and kids can be on the same tour but with age-appropriate narration for each device", phase: "6-12m", impact: "medium", effort: "large", dependencies: ["group"] },
      { id: "fm_reward_system", name: "Explorer Rewards", description: "Kids earn badges and unlock fun facts across museum visits — retention loop for families", phase: "3-6m", impact: "high", effort: "medium", dependencies: [] },
    ],
    lossConsequences: [
      "Lose 35-40% addressable market to museums' own kid programs",
      "No word-of-mouth amplification from family social sharing",
      "Competitors eventually add family mode and neutralize our lead",
    ],
    trackingMetrics: [
      { name: "Family mode tour share", current: "18%", target: "30%", timeframe: "12 months" },
      { name: "Family completion rate", current: "62%", target: "75%", timeframe: "9 months" },
      { name: "Family D30 retention", current: "9%", target: "15%", timeframe: "12 months" },
      { name: "Family NPS", current: 42, target: 65, timeframe: "12 months" },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // 3. GROUP TOURS
  // ══════════════════════════════════════════════════════════════
  {
    id: "group_tours",
    name: "Group Tour Sync",
    rationale: "Group tours (school trips, corporate events, friend groups) are a $2B+ segment and NO competitor offers synchronized digital group tours. This is a winner-take-most opportunity. The first product that nails group sync becomes the default for tour operators and museum education departments. Also creates network effects: group members become individual users.",
    currentStatus: "no_competition",
    winCondition: {
      definition: "MuseStream is the platform of choice for organized museum group visits, replacing physical tour guides for budget-constrained groups",
      measurableTarget: "500+ group tours/month; 3 museum education department partnerships; 10% of total tours are group tours",
      timeframe: "18 months",
      evidenceOfWinning: [
        "School districts purchase MuseStream group licenses",
        "Tour operators resell MuseStream group tours",
        "Group participants convert to individual paid users at 8%+",
        "Museum education departments integrate MuseStream into field trip programs",
      ],
    },
    competitors: [
      { name: "Bloomberg Connects", currentCapability: "No group features", likelyNextMove: "Unlikely — platform architecture doesn't support real-time sync", gapMonths: -24 },
      { name: "Acoustiguide", currentCapability: "Physical group headsets (hardware)", likelyNextMove: "Might add mobile group sync to protect enterprise contracts", gapMonths: -12 },
    ],
    investment: {
      level: "high",
      estimatedEngWeeks: 36,
      keyHires: ["Backend engineer (real-time sync)"],
      externalCosts: "School pilot program: $15K",
      roiHorizon: "9 months (B2B group licenses)",
    },
    initiatives: [
      { id: "gt_sync_v2", name: "Group Sync V2 (Reliability)", description: "Harden group sync for 20+ simultaneous devices on museum WiFi. Handle disconnects gracefully.", phase: "0-90d", impact: "high", effort: "large", dependencies: ["reliability"] },
      { id: "gt_guide_mode", name: "Guide Leader Mode", description: "One device leads the group — controls pace, can spotlight content, speak to group via their earphones", phase: "3-6m", impact: "high", effort: "large", dependencies: ["gt_sync_v2"] },
      { id: "gt_edu_package", name: "Education Package", description: "Pre/post-visit curriculum materials, quiz mode, learning objectives tied to museum collections", phase: "6-12m", impact: "high", effort: "medium", dependencies: [] },
      { id: "gt_booking", name: "Group Booking Flow", description: "Museums can schedule group tours, set capacity, and track attendance", phase: "6-12m", impact: "medium", effort: "medium", dependencies: ["b2b-os"] },
    ],
    lossConsequences: [
      "Miss $2B+ group tour market entirely",
      "Acoustiguide modernizes and defends enterprise contracts",
      "Lose network-effect growth from group → individual conversion",
    ],
    trackingMetrics: [
      { name: "Group tours per month", current: "120", target: "500", timeframe: "18 months" },
      { name: "Group → individual conversion", current: "3%", target: "8%", timeframe: "12 months" },
      { name: "Avg group size", current: "6", target: "12", timeframe: "12 months" },
      { name: "Education partnerships", current: "0", target: "3", timeframe: "18 months" },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // 4. ACCESSIBILITY
  // ══════════════════════════════════════════════════════════════
  {
    id: "accessibility",
    name: "Accessibility at Scale",
    rationale: "Museums have a legal and moral obligation to be accessible (ADA, EU Accessibility Act). The museum app that best serves visitors with disabilities wins institutional procurement. MuseStream's voice-first architecture is inherently accessible — we have a structural advantage. Winning here also unlocks government and foundation grants for museum partners.",
    currentStatus: "leading",
    winCondition: {
      definition: "MuseStream is the accessibility reference implementation for museum digital experiences — cited in accessibility guidelines and museum policy documents",
      measurableTarget: "WCAG 2.2 AAA certified; accessibility mode completion rate within 5% of standard; 5+ accessibility org endorsements",
      timeframe: "12 months",
      evidenceOfWinning: [
        "Accessibility organizations recommend MuseStream",
        "Museums cite accessibility compliance as reason for choosing MuseStream",
        "Accessibility mode usage matches ~15% of general population disability rate",
        "Zero accessibility-related support complaints per month",
      ],
    },
    competitors: [
      { name: "Bloomberg Connects", currentCapability: "Partial WCAG compliance; some audio descriptions", likelyNextMove: "Improve accessibility to meet legal requirements", gapMonths: -6 },
      { name: "Acoustiguide", currentCapability: "Hardware accessibility features (volume, neck loops)", likelyNextMove: "Add mobile accessibility features", gapMonths: -12 },
    ],
    investment: {
      level: "medium",
      estimatedEngWeeks: 20,
      keyHires: ["Accessibility consultant (part-time)"],
      externalCosts: "WCAG audit: $8K; assistive tech testing: $5K",
      roiHorizon: "6 months (institutional sales enablement)",
    },
    initiatives: [
      { id: "a11y_audit", name: "WCAG 2.2 AAA Audit + Remediation", description: "Independent audit by accessibility firm; fix all critical and major issues", phase: "0-90d", impact: "high", effort: "medium", dependencies: [] },
      { id: "a11y_audio_desc", name: "Enhanced Audio Descriptions", description: "AI-generated audio descriptions of artworks that go beyond alt-text — describe visual experience for blind visitors", phase: "3-6m", impact: "high", effort: "medium", dependencies: ["narration-quality"] },
      { id: "a11y_cognitive", name: "Cognitive Accessibility Mode", description: "Simplified UI, shorter narration, clearer wayfinding for visitors with cognitive disabilities", phase: "6-12m", impact: "medium", effort: "medium", dependencies: [] },
      { id: "a11y_certification", name: "Accessibility Certification", description: "Pursue formal accessibility certifications and partnerships with disability advocacy organizations", phase: "6-12m", impact: "high", effort: "small", dependencies: ["a11y_audit"] },
    ],
    lossConsequences: [
      "Lose institutional sales where accessibility is a procurement requirement",
      "Legal exposure in EU (European Accessibility Act enforcement begins 2025)",
      "Moral failure: museums serve everyone, including 15% with disabilities",
    ],
    trackingMetrics: [
      { name: "WCAG compliance level", current: "AA", target: "AAA", timeframe: "6 months" },
      { name: "Accessibility mode usage", current: "4%", target: "12%", timeframe: "12 months" },
      { name: "Accessibility mode completion rate", current: "55%", target: "68%", timeframe: "9 months" },
      { name: "Accessibility complaints/month", current: "8", target: "0", timeframe: "6 months" },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // 5. OFFLINE RESILIENCE
  // ══════════════════════════════════════════════════════════════
  {
    id: "offline_resilience",
    name: "Offline Resilience",
    rationale: "Museums have notoriously poor WiFi. 40-60% of museum visitors experience connectivity issues mid-tour. An app that breaks when WiFi drops is useless in the primary use context. Our mobile-excellence work gives us a lead — now we must make offline the default experience quality, not a fallback.",
    currentStatus: "parity",
    winCondition: {
      definition: "MuseStream tours work flawlessly without any connectivity — pre-downloaded audio, cached narration, local-first architecture",
      measurableTarget: "Offline tour completion rate within 3% of online; zero 'no connection' error reports; 90%+ tours pre-cached before museum entry",
      timeframe: "9 months",
      evidenceOfWinning: [
        "Users don't notice or care about WiFi status during tours",
        "Museum partners report zero connectivity complaints",
        "Tour completion rate unaffected by network conditions",
        "App store reviews praise offline reliability",
      ],
    },
    competitors: [
      { name: "SmartGuide", currentCapability: "Full offline downloads (good)", likelyNextMove: "Improve download speed and size", gapMonths: 0 },
      { name: "izi.TRAVEL", currentCapability: "Full offline (good)", likelyNextMove: "Maintain", gapMonths: 0 },
      { name: "Bloomberg Connects", currentCapability: "Partial offline (poor)", likelyNextMove: "Improve offline caching", gapMonths: -6 },
    ],
    investment: {
      level: "medium",
      estimatedEngWeeks: 18,
      roiHorizon: "3 months (completion rate uplift → retention)",
    },
    initiatives: [
      { id: "off_smart_prefetch", name: "Smart Pre-fetch", description: "Automatically download upcoming museum tour when user is on WiFi near museum (geo-fence trigger)", phase: "0-90d", impact: "high", effort: "medium", dependencies: ["mobile-excellence"] },
      { id: "off_progressive_dl", name: "Progressive Download", description: "Download narration progressively: first 5 stops immediately, remaining in background", phase: "0-90d", impact: "medium", effort: "small", dependencies: [] },
      { id: "off_delta_sync", name: "Delta Sync", description: "Only sync changes when content updates — don't re-download entire tour", phase: "3-6m", impact: "medium", effort: "medium", dependencies: [] },
      { id: "off_offline_qa", name: "Offline Q&A (Cached)", description: "Cache common Q&A responses for top-50 artworks per museum — works offline", phase: "6-12m", impact: "high", effort: "large", dependencies: ["narration-quality"] },
    ],
    lossConsequences: [
      "30-40% of tours fail due to connectivity — destroying completion rates",
      "Museum partners receive complaints and blame MuseStream",
      "Competitors with better offline win in museums with poor WiFi (most museums)",
    ],
    trackingMetrics: [
      { name: "Offline tour completion rate", current: "58%", target: "70%", timeframe: "9 months" },
      { name: "Connection error reports/week", current: "45", target: "<5", timeframe: "6 months" },
      { name: "Pre-cache success rate", current: "42%", target: "90%", timeframe: "6 months" },
      { name: "Offline/online completion gap", current: "14%", target: "<3%", timeframe: "9 months" },
    ],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get a battleground by ID */
export function getBattleground(id: BattlegroundId): Battleground | undefined {
  return BATTLEGROUNDS.find((b) => b.id === id);
}

/** Get all battlegrounds sorted by investment required */
export function getBattlegroundsByInvestment(): Battleground[] {
  const investmentOrder: Record<InvestmentLevel, number> = { low: 0, medium: 1, high: 2, very_high: 3 };
  return [...BATTLEGROUNDS].sort((a, b) => investmentOrder[a.investment.level] - investmentOrder[b.investment.level]);
}

/** Get all initiatives across all battlegrounds for a given phase */
export function getInitiativesForPhase(phase: BattlegroundInitiative["phase"]): Array<{ battleground: string; initiative: BattlegroundInitiative }> {
  const results: Array<{ battleground: string; initiative: BattlegroundInitiative }> = [];
  for (const b of BATTLEGROUNDS) {
    for (const i of b.initiatives) {
      if (i.phase === phase) results.push({ battleground: b.name, initiative: i });
    }
  }
  return results;
}

/** Calculate total engineering weeks across all battlegrounds */
export function totalEngineeringInvestment(): number {
  return BATTLEGROUNDS.reduce((sum, b) => sum + b.investment.estimatedEngWeeks, 0);
}

/** Get battlegrounds where we're behind */
export function getWeaknesses(): Battleground[] {
  return BATTLEGROUNDS.filter((b) => b.currentStatus === "behind" || b.currentStatus === "parity");
}
