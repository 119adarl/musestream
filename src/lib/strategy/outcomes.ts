/**
 * =============================================================================
 * OUTCOMES — Quantified targets, kill criteria, and pivot triggers
 * =============================================================================
 *
 * Every strategic initiative must tie to a MEASURABLE outcome.
 * This module defines:
 *
 *   1. MARKET SHARE TARGETS — SOM progression over 18 months
 *   2. PARTNERSHIP GROWTH   — Museum partner count and cluster density
 *   3. CONVERSION TARGETS   — Free → paid funnel targets by phase
 *   4. REVENUE TARGETS      — MRR progression and revenue mix
 *   5. KILL CRITERIA        — When to STOP investing in an initiative
 *   6. PIVOT TRIGGERS       — When to fundamentally change strategy
 *   7. ASSUMPTIONS          — Explicit assumptions underlying all targets
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type TargetTimeframe = "90d" | "6m" | "12m" | "18m";
export type Confidence = "high" | "medium" | "low";

export interface QuantifiedTarget {
  id: string;
  name: string;
  description: string;
  category: "market_share" | "partnerships" | "conversion" | "revenue" | "engagement" | "quality";
  targets: Record<TargetTimeframe, TargetValue>;
  /** What drives this metric */
  drivers: string[];
  /** Key assumption underlying this target */
  keyAssumption: string;
  /** Confidence in hitting 12-month target */
  confidence: Confidence;
}

export interface TargetValue {
  value: number | string;
  unit: string;
}

export interface KillCriterion {
  id: string;
  initiative: string;
  description: string;
  /** Measurable condition that triggers kill */
  killCondition: string;
  /** When to evaluate */
  evaluationDate: string;
  /** Investment at risk if killed */
  sunkCost: string;
  /** What to do instead */
  fallbackPlan: string;
  /** Who makes the kill decision */
  decisionMaker: string;
}

export interface PivotTrigger {
  id: string;
  name: string;
  description: string;
  /** Observable signal that triggers the pivot */
  triggerSignal: string;
  /** Threshold that constitutes a trigger */
  threshold: string;
  /** What changes if we pivot */
  pivotTo: string;
  /** Impact of not pivoting */
  costOfInaction: string;
  /** Probability this trigger fires within 18 months */
  probability: Confidence;
}

export interface StrategicAssumption {
  id: string;
  assumption: string;
  evidence: string;
  /** What happens if this assumption is wrong */
  ifWrong: string;
  /** How we'll know it's wrong */
  validationSignal: string;
  confidence: Confidence;
}

// =============================================================================
// QUANTIFIED TARGETS
// =============================================================================

export const TARGETS: QuantifiedTarget[] = [
  // ── Market Share ──────────────────────────────────────────
  {
    id: "t_market_share",
    name: "Market Share (SOM)",
    description: "Share of serviceable obtainable market (museums in supported languages with 50K+ annual visitors)",
    category: "market_share",
    targets: {
      "90d": { value: "0.3%", unit: "%" },
      "6m": { value: "0.8%", unit: "%" },
      "12m": { value: "1.5%", unit: "%" },
      "18m": { value: "2.5%", unit: "%" },
    },
    drivers: ["Museum partner count", "Visitor conversion at partner museums", "Word-of-mouth growth"],
    keyAssumption: "Each museum partner contributes ~1000 monthly active users on average",
    confidence: "medium",
  },

  // ── Partnerships ──────────────────────────────────────────
  {
    id: "t_total_partners",
    name: "Total Museum Partners",
    description: "Active museum partners with signed agreements and live tours",
    category: "partnerships",
    targets: {
      "90d": { value: 15, unit: "museums" },
      "6m": { value: 25, unit: "museums" },
      "12m": { value: 40, unit: "museums" },
      "18m": { value: 100, unit: "museums" },
    },
    drivers: ["Sales team capacity", "NYC/London/Paris cluster effect", "Partner referral program"],
    keyAssumption: "Sales cycle averages 3 months from lead to active",
    confidence: "medium",
  },

  {
    id: "t_cluster_cities",
    name: "Cluster Cities (3+ partners)",
    description: "Cities with 3+ active museum partners (network effect threshold)",
    category: "partnerships",
    targets: {
      "90d": { value: 1, unit: "cities" },
      "6m": { value: 3, unit: "cities" },
      "12m": { value: 5, unit: "cities" },
      "18m": { value: 8, unit: "cities" },
    },
    drivers: ["Concentrated sales effort per city", "Cluster flywheel (museums see peers on platform)"],
    keyAssumption: "Cluster effect kicks in at 3+ museums per city, driving organic inbound from remaining museums",
    confidence: "medium",
  },

  {
    id: "t_tier1_partners",
    name: "Tier 1 Museum Partners (1M+ visitors)",
    description: "Major museums with 1M+ annual visitors — lighthouse accounts",
    category: "partnerships",
    targets: {
      "90d": { value: 3, unit: "museums" },
      "6m": { value: 6, unit: "museums" },
      "12m": { value: 10, unit: "museums" },
      "18m": { value: 15, unit: "museums" },
    },
    drivers: ["Factuality track record", "Curator review workflow", "Competitor quality gaps"],
    keyAssumption: "Tier 1 museums are the hardest to sign but drive the most visitors and brand credibility",
    confidence: "low",
  },

  // ── Conversion ────────────────────────────────────────────
  {
    id: "t_visitor_to_tour",
    name: "Visitor → Tour Start Rate",
    description: "Percentage of app visitors who start a tour",
    category: "conversion",
    targets: {
      "90d": { value: 38, unit: "%" },
      "6m": { value: 42, unit: "%" },
      "12m": { value: 48, unit: "%" },
      "18m": { value: 52, unit: "%" },
    },
    drivers: ["Onboarding optimization", "QR code entry at museums", "Offline pre-cache (fast start)"],
    keyAssumption: "Museum QR code placement drives 60%+ of app opens at partner museums",
    confidence: "high",
  },

  {
    id: "t_tour_completion",
    name: "Tour Completion Rate",
    description: "Percentage of started tours where user visits ≥80% of stops",
    category: "engagement",
    targets: {
      "90d": { value: 68, unit: "%" },
      "6m": { value: 72, unit: "%" },
      "12m": { value: 76, unit: "%" },
      "18m": { value: 78, unit: "%" },
    },
    drivers: ["Narration quality", "Offline reliability", "Personalization", "Audio continuity"],
    keyAssumption: "Completion rate is the strongest signal of product-market fit and drives retention",
    confidence: "high",
  },

  {
    id: "t_free_to_paid",
    name: "Free → Paid Conversion Rate",
    description: "Percentage of free users who convert to a paid plan (monthly)",
    category: "conversion",
    targets: {
      "90d": { value: 4.5, unit: "%" },
      "6m": { value: 6, unit: "%" },
      "12m": { value: 8, unit: "%" },
      "18m": { value: 10, unit: "%" },
    },
    drivers: ["Value-moment paywall triggers", "Family mode premium features", "Group tour licenses"],
    keyAssumption: "Behavioral paywalls at value moments (3rd audio play, Q&A, group invite) drive higher conversion than static paywalls",
    confidence: "medium",
  },

  // ── Revenue ───────────────────────────────────────────────
  {
    id: "t_mrr",
    name: "Monthly Recurring Revenue",
    description: "Total MRR from B2C subscriptions + B2B partner SaaS",
    category: "revenue",
    targets: {
      "90d": { value: 25000, unit: "USD" },
      "6m": { value: 50000, unit: "USD" },
      "12m": { value: 120000, unit: "USD" },
      "18m": { value: 250000, unit: "USD" },
    },
    drivers: ["User growth", "Conversion rate", "Partner SaaS revenue", "Group licenses"],
    keyAssumption: "Revenue mix shifts from 90% B2C / 10% B2B today to 60% B2C / 40% B2B by 18 months",
    confidence: "medium",
  },

  {
    id: "t_b2b_revenue_share",
    name: "B2B Revenue Share",
    description: "Percentage of MRR from museum partner SaaS subscriptions",
    category: "revenue",
    targets: {
      "90d": { value: 12, unit: "%" },
      "6m": { value: 20, unit: "%" },
      "12m": { value: 30, unit: "%" },
      "18m": { value: 40, unit: "%" },
    },
    drivers: ["Partner count growth", "Partner tier upgrades", "Education group licenses"],
    keyAssumption: "B2B revenue is stickier and higher-margin than B2C; diversification reduces risk",
    confidence: "medium",
  },

  // ── Quality ───────────────────────────────────────────────
  {
    id: "t_factuality_score",
    name: "Factuality Eval Score",
    description: "Automated factuality score on standardized eval suite",
    category: "quality",
    targets: {
      "90d": { value: 93, unit: "%" },
      "6m": { value: 96, unit: "%" },
      "12m": { value: 97, unit: "%" },
      "18m": { value: 98, unit: "%" },
    },
    drivers: ["Provenance engine", "Hallucination shield", "Curator feedback loop"],
    keyAssumption: "Factuality is the #1 driver of museum partner trust and the hardest quality dimension for competitors to match",
    confidence: "high",
  },
];

// =============================================================================
// KILL CRITERIA
// =============================================================================

export const KILL_CRITERIA: KillCriterion[] = [
  {
    id: "kill_group_tours",
    initiative: "Group Tour Sync",
    description: "Kill or pivot group tours if they don't achieve product-market fit with organized groups",
    killCondition: "Group tours < 200/month AND group → individual conversion < 3% after 9 months of investment",
    evaluationDate: "Month 9",
    sunkCost: "~36 engineering weeks ($180K equivalent)",
    fallbackPlan: "Redirect engineering to deepen 1-on-1 personalization. Group sync tech can be repurposed for family sync.",
    decisionMaker: "CPO + CEO",
  },
  {
    id: "kill_education",
    initiative: "Education Market",
    description: "Kill education initiative if school adoption is too slow or economics don't work",
    killCondition: "Fewer than 2 education partnerships signed AND education revenue < $10K ARR after 12 months",
    evaluationDate: "Month 12",
    sunkCost: "~10 engineering weeks + $15K pilot costs",
    fallbackPlan: "Focus education content as a feature for family mode rather than a separate B2B vertical",
    decisionMaker: "Head of partnerships + CPO",
  },
  {
    id: "kill_data_licensing",
    initiative: "Data Licensing",
    description: "Kill data licensing if demand doesn't materialize or creates partner conflicts",
    killCondition: "Zero licensing agreements signed after 6 months of sales effort OR any partner objects to data usage",
    evaluationDate: "Month 18",
    sunkCost: "~4 engineering weeks + legal costs ($20K)",
    fallbackPlan: "Keep knowledge graph as internal asset for narration quality. Don't monetize externally.",
    decisionMaker: "CEO + Head of partnerships",
  },
  {
    id: "kill_asia",
    initiative: "Asia Market Entry",
    description: "Kill or pause Asia expansion if localization quality or partner interest is insufficient",
    killCondition: "Fewer than 2 Asian partners after 6 months of BD effort OR user satisfaction score in Japanese < 3.5/5",
    evaluationDate: "Month 18",
    sunkCost: "~6 engineering weeks + $40K travel/BD",
    fallbackPlan: "Double down on Europe and Latin America where language/cultural proximity is easier",
    decisionMaker: "CEO + Head of international",
  },
  {
    id: "kill_family_rewards",
    initiative: "Family Explorer Rewards",
    description: "Kill rewards system if it doesn't drive family retention",
    killCondition: "Family D30 retention doesn't improve by at least 3pp within 6 months of launch",
    evaluationDate: "Month 9",
    sunkCost: "~8 engineering weeks",
    fallbackPlan: "Simplify family mode to age-adaptive narration only. Redirect effort to offline Q&A.",
    decisionMaker: "Product lead",
  },
];

// =============================================================================
// PIVOT TRIGGERS
// =============================================================================

export const PIVOT_TRIGGERS: PivotTrigger[] = [
  {
    id: "pivot_google_audio",
    name: "Google Launches In-Person Audio Tours",
    description: "Google Arts & Culture adds in-museum audio tour functionality with AI narration",
    triggerSignal: "Google announces or launches in-person audio tour feature with neural TTS",
    threshold: "Feature available in 10+ museums",
    pivotTo: "Accelerate moat deepening (provenance, partner exclusives, personalization). Position as 'premium curated' vs Google's 'free generic'. Consider B2B-only pivot if B2C becomes unwinnable.",
    costOfInaction: "Google's distribution advantage could capture 50%+ of market within 12 months",
    probability: "low",
  },
  {
    id: "pivot_bloomberg_ai",
    name: "Bloomberg Adds AI Personalization",
    description: "Bloomberg Connects adds adaptive personalization or AI narration to their free platform",
    triggerSignal: "Bloomberg Connects launches personalized tours or AI narration features",
    threshold: "Feature available at 50+ museums",
    pivotTo: "Differentiate on depth (Q&A, group sync, family mode, education). Bloomberg can't move fast on all fronts. Accelerate features they can't match (group sync, offline Q&A).",
    costOfInaction: "Bloomberg's museum network + free pricing + AI quality = very strong position",
    probability: "medium",
  },
  {
    id: "pivot_quality_ceiling",
    name: "AI Quality Ceiling Hit",
    description: "Factuality score stalls below 95% despite continued investment — AI narration quality can't match human-written content",
    triggerSignal: "Factuality score hasn't improved in 2 consecutive quarters despite investment",
    threshold: "Score stuck below 95% at month 9",
    pivotTo: "Hybrid model: AI-generated narration + human expert review for ALL tours (not just curator review for partners). Higher cost but guaranteed quality. Adjust pricing upward to cover human review costs.",
    costOfInaction: "Museum partners lose trust; quality argument against Bloomberg collapses",
    probability: "low",
  },
  {
    id: "pivot_b2c_uneconomic",
    name: "B2C Unit Economics Don't Work",
    description: "Customer acquisition cost exceeds LTV for B2C users — subscription model not viable at scale",
    triggerSignal: "CAC payback period > 18 months AND free→paid conversion < 4% after optimization",
    threshold: "Both conditions true at month 12",
    pivotTo: "Pivot to B2B-only: museum-funded model where museums pay for visitor access. Bloomberg model but with personalization. Keeps technology but changes go-to-market.",
    costOfInaction: "Cash burn accelerates without path to profitability",
    probability: "medium",
  },
  {
    id: "pivot_museum_consortium",
    name: "Museum Consortium Open-Source Alternative",
    description: "Major museum associations (AAM, ICOM) launch a shared open-source digital guide platform",
    triggerSignal: "AAM or ICOM announces consortium digital guide initiative with 20+ museums committed",
    threshold: "Consortium platform launches in beta at 10+ museums",
    pivotTo: "Offer MuseStream as the AI layer ON TOP of the consortium platform. Become the premium upgrade path rather than competing head-on with a free institutional standard.",
    costOfInaction: "Consortium becomes the default; MuseStream excluded from museum procurement",
    probability: "low",
  },
];

// =============================================================================
// STRATEGIC ASSUMPTIONS
// =============================================================================

export const ASSUMPTIONS: StrategicAssumption[] = [
  {
    id: "a_quality_wins",
    assumption: "Visitors will choose and pay for higher-quality AI narration over free but generic alternatives",
    evidence: "Premium audio guide rentals ($5-10) exist at most major museums. Visitors already pay for quality. App store reviews of free alternatives consistently complain about narration quality.",
    ifWrong: "MuseStream must compete on distribution and price, not quality. B2B-only model becomes more attractive.",
    validationSignal: "Free→paid conversion rate: if < 3% after 6 months of optimization, assumption is weakening",
    confidence: "high",
  },
  {
    id: "a_cluster_effect",
    assumption: "Regional museum cluster density (3+ museums/city) creates a network effect that drives organic growth",
    evidence: "City-pass tourism products (CityPASS, Go City) prove tourists want bundled multi-attraction products. One app for multiple museums is more convenient.",
    ifWrong: "Each museum partnership is isolated — no network effect. Growth is linear, not exponential. Sales cost stays high.",
    validationSignal: "Organic visitor-to-museum-app installs in cluster cities vs non-cluster cities. Expect 2x+ differential.",
    confidence: "medium",
  },
  {
    id: "a_museum_budgets",
    assumption: "Museums have budget ($200-2000/month) for digital experience SaaS and will prioritize this over other tech spending",
    evidence: "Museum tech budgets are growing post-COVID. AAM survey shows 68% of museums plan to increase digital spending. Acoustiguide charges $50-500K/year, showing willingness to pay at the high end.",
    ifWrong: "B2B revenue growth stalls. Must grow B2C revenue faster or offer free tier to museums.",
    validationSignal: "Partner close rate: if < 15% of qualified leads convert, budget may be the blocker",
    confidence: "medium",
  },
  {
    id: "a_ai_trust",
    assumption: "Museums will trust AI-generated narration (with provenance and curator review) within 6 months of pilot",
    evidence: "Early partner feedback is positive once they see provenance system. Curator review workflow addresses #1 objection.",
    ifWrong: "Pilot-to-active conversion takes 12+ months. Cash burn during long pilots is unsustainable. May need to offer human-reviewed guarantee.",
    validationSignal: "Pilot-to-contract conversion: if < 50% of pilots convert to paid contracts, trust is insufficient",
    confidence: "medium",
  },
  {
    id: "a_personalization_value",
    assumption: "Personalization creates measurable improvement in tour completion and user satisfaction after 3+ tours",
    evidence: "Internal A/B tests show +5pp completion rate for personalized vs generic. Music streaming (Spotify Discover Weekly) proves personalization drives retention at scale.",
    ifWrong: "Personalization moat doesn't compound. Must rely on data and partner moats. Personalization engineering investment may be better spent elsewhere.",
    validationSignal: "D30 retention gap: personalized vs cold-start users. If gap < 2pp after 9 months, assumption is weak.",
    confidence: "high",
  },
  {
    id: "a_offline_critical",
    assumption: "Museum WiFi is sufficiently unreliable that offline-first is a meaningful competitive advantage",
    evidence: "40-60% of museum visitors report connectivity issues. Our analytics show 30% of tour drops correlate with network events.",
    ifWrong: "Museums improve WiFi (5G rollout, museum WiFi investment). Offline becomes table stakes, not differentiator.",
    validationSignal: "If offline error reports drop below 5/week organically (not from our improvements), museums are solving WiFi",
    confidence: "high",
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get a target by ID */
export function getTarget(id: string): QuantifiedTarget | undefined {
  return TARGETS.find((t) => t.id === id);
}

/** Get targets by category */
export function getTargetsByCategory(category: QuantifiedTarget["category"]): QuantifiedTarget[] {
  return TARGETS.filter((t) => t.category === category);
}

/** Get all targets for a specific timeframe */
export function getTargetsForTimeframe(timeframe: TargetTimeframe): Array<{ name: string; value: string | number; unit: string }> {
  return TARGETS.map((t) => ({
    name: t.name,
    value: t.targets[timeframe].value,
    unit: t.targets[timeframe].unit,
  }));
}

/** Get kill criterion by initiative */
export function getKillCriterion(initiative: string): KillCriterion | undefined {
  return KILL_CRITERIA.find((k) => k.initiative.toLowerCase().includes(initiative.toLowerCase()));
}

/** Get pivot triggers by probability */
export function getPivotTriggersByProbability(probability: Confidence): PivotTrigger[] {
  return PIVOT_TRIGGERS.filter((p) => p.probability === probability);
}

/** Get assumptions that are low confidence (highest risk) */
export function getRiskyAssumptions(): StrategicAssumption[] {
  return ASSUMPTIONS.filter((a) => a.confidence === "low");
}

/** Evaluate an assumption: is the validation signal being violated? */
export function checkAssumptionHealth(assumptionId: string, validationMetric: number, warningThreshold: number): "healthy" | "warning" | "violated" {
  const assumption = ASSUMPTIONS.find((a) => a.id === assumptionId);
  if (!assumption) return "healthy";
  if (validationMetric < warningThreshold * 0.5) return "violated";
  if (validationMetric < warningThreshold) return "warning";
  return "healthy";
}
