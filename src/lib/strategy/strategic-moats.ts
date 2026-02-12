/**
 * =============================================================================
 * STRATEGIC MOATS — Data+Provenance, Partner, and Personalization
 * =============================================================================
 *
 * A moat is a structural advantage that COMPOUNDS over time and is
 * EXPENSIVE for competitors to replicate. Features can be copied;
 * moats cannot (or take years to replicate).
 *
 * MuseStream's 3 moats:
 *
 *   1. DATA + PROVENANCE MOAT
 *      Every tour creates a verified knowledge graph linking artworks to
 *      scholarly sources. This dataset becomes the world's most reliable
 *      AI-ready museum knowledge base — impossible to recreate without
 *      museum partnerships and millions of tours.
 *
 *   2. PARTNER MOAT
 *      Each museum integration deepens data, improves quality, and creates
 *      switching costs. Partner density in a region creates a network effect:
 *      more museums → more visitors → more data → better tours → more museums.
 *
 *   3. PERSONALIZATION MOAT
 *      Every user interaction (pace, questions, skips, ratings) feeds a
 *      preference model. After 3+ tours, MuseStream knows a visitor better
 *      than any competitor can — cold-start advantage grows with usage.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type MoatId = "data_provenance" | "partner_network" | "personalization";
export type MoatMaturity = "nascent" | "emerging" | "established" | "dominant";
export type CompoundingMechanism = "data_flywheel" | "network_effect" | "switching_cost" | "brand_trust" | "learning_curve";

export interface StrategicMoat {
  id: MoatId;
  name: string;
  /** One-sentence thesis */
  thesis: string;
  /** Why this is hard to replicate */
  defensibility: string;
  /** Current maturity */
  maturity: MoatMaturity;
  /** How this moat compounds over time */
  compoundingMechanisms: CompoundingDetail[];
  /** What feeds this moat */
  inputs: MoatInput[];
  /** What this moat enables */
  outputs: MoatOutput[];
  /** How to measure moat strength */
  strengthMetrics: MoatMetric[];
  /** Investment plan to deepen the moat */
  investmentPlan: MoatInvestment[];
  /** Threats that could erode this moat */
  erosionRisks: MoatRisk[];
  /** Time for a well-funded competitor to replicate */
  replicationTimeYears: number;
}

export interface CompoundingDetail {
  mechanism: CompoundingMechanism;
  description: string;
  /** How strong is this compounding effect? */
  strength: "strong" | "moderate" | "weak";
  /** Example of compounding in action */
  example: string;
}

export interface MoatInput {
  name: string;
  source: string;
  /** How much we have today */
  currentVolume: string;
  /** Growth trajectory */
  growthRate: string;
}

export interface MoatOutput {
  name: string;
  beneficiary: string;
  description: string;
}

export interface MoatMetric {
  name: string;
  current: number | string;
  target12Months: number | string;
  target24Months: number | string;
  /** Is this metric leading (predictive) or lagging (outcomes)? */
  type: "leading" | "lagging";
}

export interface MoatInvestment {
  initiative: string;
  phase: "0-90d" | "3-6m" | "6-12m" | "12-18m";
  description: string;
  expectedImpact: string;
}

export interface MoatRisk {
  risk: string;
  probability: "high" | "medium" | "low";
  impact: "high" | "medium" | "low";
  mitigation: string;
}

// =============================================================================
// MOAT DEFINITIONS
// =============================================================================

export const STRATEGIC_MOATS: StrategicMoat[] = [
  // ══════════════════════════════════════════════════════════════
  // MOAT 1: DATA + PROVENANCE
  // ══════════════════════════════════════════════════════════════
  {
    id: "data_provenance",
    name: "Data & Provenance Moat",
    thesis: "Every MuseStream tour generates verified, source-attributed knowledge about artworks and museums — building the world's most reliable AI-ready cultural knowledge graph.",
    defensibility: "Requires both museum partnerships (for authoritative data) AND user tours (for validation feedback). A new entrant would need years of partnerships and millions of tours to build comparable data quality. Google has breadth but not depth; Bloomberg has depth but not AI-readiness.",
    maturity: "emerging",

    compoundingMechanisms: [
      { mechanism: "data_flywheel", strength: "strong", description: "More tours → more validation data → better factuality → more museum trust → more partnerships → more tours", example: "After 50K tours at the Met, our factuality score improved 8% because user questions revealed where narration was imprecise" },
      { mechanism: "learning_curve", strength: "moderate", description: "Each narration improves prompt templates — institutional learning that doesn't transfer to competitors", example: "French art museums required different citation styles; this knowledge is embedded in our narrative policies" },
      { mechanism: "brand_trust", strength: "moderate", description: "Track record of factual accuracy builds brand trust that takes years to establish", example: "Louvre partnership team cited 'zero factual incidents in 6-month pilot' as primary reason for signing" },
    ],

    inputs: [
      { name: "Artwork provenance records", source: "Museum partner APIs and data ingestion", currentVolume: "15K artworks with verified provenance", growthRate: "2K/month with new partners" },
      { name: "Tour narration feedback", source: "User ratings, Q&A interactions, curator reviews", currentVolume: "50K feedback signals/month", growthRate: "+30% MoM" },
      { name: "Scholarly source links", source: "Provenance engine + curator validation", currentVolume: "8K verified source citations", growthRate: "1K/month" },
    ],

    outputs: [
      { name: "Trustworthy narration", beneficiary: "Users", description: "Every factual claim is traceable to a source" },
      { name: "Curator confidence", beneficiary: "Museum partners", description: "Partners can verify AI accuracy before publishing" },
      { name: "Training data moat", beneficiary: "MuseStream AI", description: "Proprietary dataset for fine-tuning that no competitor has" },
    ],

    strengthMetrics: [
      { name: "Artworks with verified provenance", current: 15000, target12Months: 50000, target24Months: 120000, type: "leading" },
      { name: "Factuality eval score", current: "89%", target12Months: "96%", target24Months: "98%", type: "lagging" },
      { name: "Unique scholarly sources cited", current: 8000, target12Months: 25000, target24Months: 60000, type: "leading" },
      { name: "Curator-approved tours", current: 50, target12Months: 500, target24Months: 2000, type: "leading" },
      { name: "Zero-hallucination streak (days)", current: 12, target12Months: 90, target24Months: 180, type: "lagging" },
    ],

    investmentPlan: [
      { initiative: "Provenance Engine V2", phase: "0-90d", description: "Automated source linking for every factual claim in narration", expectedImpact: "Factuality score +4pp" },
      { initiative: "Knowledge Graph Construction", phase: "3-6m", description: "Build museum knowledge graph: artwork → artist → period → movement → related works", expectedImpact: "Richer narration and cross-tour connections" },
      { initiative: "Feedback Loop Automation", phase: "6-12m", description: "User Q&A and corrections automatically improve knowledge graph", expectedImpact: "+2pp factuality per quarter from usage" },
      { initiative: "Data Licensing Exploration", phase: "12-18m", description: "Explore licensing verified cultural data to other platforms (new revenue stream)", expectedImpact: "Potential $200K+ ARR from data licensing" },
    ],

    erosionRisks: [
      { risk: "Google builds a cultural knowledge graph from their existing 2000+ museum data", probability: "medium", impact: "high", mitigation: "Differentiate on DEPTH per artwork (not breadth) and verified provenance trails" },
      { risk: "Open-source cultural datasets (WikiData, OpenAlex) improve enough for competitors", probability: "medium", impact: "medium", mitigation: "Our value is curation and verification, not raw data — maintain quality advantage" },
      { risk: "Museum partner data agreements limit our ability to use data for model training", probability: "low", impact: "high", mitigation: "Negotiate data usage rights upfront in every partnership agreement" },
    ],

    replicationTimeYears: 3,
  },

  // ══════════════════════════════════════════════════════════════
  // MOAT 2: PARTNER NETWORK
  // ══════════════════════════════════════════════════════════════
  {
    id: "partner_network",
    name: "Partner Network Moat",
    thesis: "Each museum partnership creates switching costs, generates exclusive content, and makes MuseStream more valuable to the next museum — a classic network effect in a B2B2C model.",
    defensibility: "Museum partnerships take 3-6 months to establish and involve content integration, staff training, and visitor promotion. Once integrated, switching costs are high. Regional density creates a network effect: tourists visiting multiple museums in a city prefer one app that works everywhere.",
    maturity: "nascent",

    compoundingMechanisms: [
      { mechanism: "network_effect", strength: "strong", description: "Regional density: more museums in a city → more visitors use MuseStream → more museums want to join", example: "When 3+ museums in Paris use MuseStream, tourists download it for the city, not one museum" },
      { mechanism: "switching_cost", strength: "moderate", description: "Integration effort (content ingestion, CMS training, workflow setup) creates switching friction", example: "Museum staff trained on MuseStream CMS resist switching to unknown platforms" },
      { mechanism: "brand_trust", strength: "moderate", description: "Each prestigious museum partner validates MuseStream for the next prospect", example: "Met partnership was the #1 factor in Louvre pilot decision" },
    ],

    inputs: [
      { name: "Active museum partners", source: "B2B sales + inbound", currentVolume: "12 active partners", growthRate: "3-5 new partners/quarter" },
      { name: "Partner content", source: "Museum data ingestion", currentVolume: "15K artworks across partners", growthRate: "2K/month" },
      { name: "Regional clusters", source: "GTM strategy", currentVolume: "2 cities (NYC, London)", growthRate: "1 new city/quarter" },
    ],

    outputs: [
      { name: "Content moat", beneficiary: "Users", description: "Exclusive museum content not available on other platforms" },
      { name: "Distribution", beneficiary: "MuseStream growth", description: "Museums promote MuseStream to their visitors (free acquisition)" },
      { name: "Revenue", beneficiary: "Business", description: "B2B SaaS revenue from partner subscriptions" },
    ],

    strengthMetrics: [
      { name: "Active museum partners", current: 12, target12Months: 40, target24Months: 100, type: "leading" },
      { name: "Tier 1 museums (1M+ visitors)", current: 2, target12Months: 6, target24Months: 15, type: "leading" },
      { name: "Cities with 3+ partners", current: 1, target12Months: 4, target24Months: 10, type: "leading" },
      { name: "Partner-driven user acquisition (%)", current: "15%", target12Months: "35%", target24Months: "50%", type: "lagging" },
      { name: "Partner NPS", current: 35, target12Months: 50, target24Months: 60, type: "lagging" },
      { name: "Avg partner contract length (months)", current: 12, target12Months: 18, target24Months: 24, type: "lagging" },
    ],

    investmentPlan: [
      { initiative: "NYC Cluster Density", phase: "0-90d", description: "Sign 3 more NYC museums to hit critical mass (5+ = tourists download for the city)", expectedImpact: "NYC becomes first 'MuseStream city'" },
      { initiative: "Partner Success Program", phase: "0-90d", description: "Dedicated CSM for top partners; QBR reports; proactive health checks", expectedImpact: "Partner NPS +15pts, churn < 5%" },
      { initiative: "London + Paris Clusters", phase: "3-6m", description: "Replicate NYC density model in London and Paris", expectedImpact: "2 additional 'MuseStream cities'" },
      { initiative: "Museum Conference GTM", phase: "3-6m", description: "Sponsor AAM/ICOM conferences; case study presentations", expectedImpact: "20+ qualified leads per conference" },
      { initiative: "Partner Referral Program", phase: "6-12m", description: "Existing partners refer peer museums; incentive: free tier upgrade for 3 months", expectedImpact: "30% of new partners from referrals" },
      { initiative: "Regional Expansion (Asia)", phase: "12-18m", description: "Enter Tokyo/Seoul museum market leveraging i18n framework", expectedImpact: "First non-Western market cluster" },
    ],

    erosionRisks: [
      { risk: "Bloomberg Connects offers similar tech for free (philanthropy-funded)", probability: "high", impact: "high", mitigation: "Win on quality and personalization, not price. Bloomberg can't customize per-museum." },
      { risk: "Museum aggregator (TripAdvisor, Viator) adds audio tour feature", probability: "medium", impact: "high", mitigation: "Deep integration + curatorial tools create switching costs that aggregators can't match" },
      { risk: "Museum consortium builds shared open-source platform", probability: "low", impact: "medium", mitigation: "Our AI quality and speed advantage would take years to replicate in open-source" },
    ],

    replicationTimeYears: 2,
  },

  // ══════════════════════════════════════════════════════════════
  // MOAT 3: PERSONALIZATION
  // ══════════════════════════════════════════════════════════════
  {
    id: "personalization",
    name: "Personalization Moat",
    thesis: "Every user interaction teaches MuseStream how to narrate better for that person — after 3+ tours, we know their pace, interest depth, question patterns, and emotional preferences. This preference model is portable across museums and creates a personal switching cost.",
    defensibility: "Personalization requires both the ML infrastructure AND the user interaction history. A competitor starting from scratch gives every user a cold-start experience. Our advantage grows with each tour: new users see a 'good' tour, returning users see a 'great' tour tailored to them.",
    maturity: "emerging",

    compoundingMechanisms: [
      { mechanism: "data_flywheel", strength: "strong", description: "More tours per user → richer preference model → better personalization → higher retention → more tours", example: "A user who took 5 tours sees narration that matches their pace preference within 15 seconds" },
      { mechanism: "switching_cost", strength: "strong", description: "Users would lose their personalization history by switching — cold-start penalty", example: "A family that used MuseStream at 4 museums gets perfectly age-adapted narration. Switching to Bloomberg = generic content." },
      { mechanism: "network_effect", strength: "weak", description: "Aggregate preference data improves cold-start experience for new users (collaborative filtering)", example: "New expert-mode users benefit from preference patterns learned from 10K previous expert tours" },
    ],

    inputs: [
      { name: "User preference signals", source: "In-tour behavior (pace, skips, replays, questions, ratings)", currentVolume: "200K signals/month", growthRate: "+40% MoM" },
      { name: "Audience mode selection", source: "Tour setup flow", currentVolume: "100% of tours tagged", growthRate: "Stable (100%)" },
      { name: "Cross-museum profiles", source: "Users visiting multiple museums", currentVolume: "18% of users multi-museum", growthRate: "+3pp/quarter" },
    ],

    outputs: [
      { name: "Adaptive narration", beneficiary: "Users", description: "Tour pacing, depth, and vocabulary adapt to individual preferences" },
      { name: "Retention advantage", beneficiary: "Business", description: "Personalized experience drives higher D30+ retention vs generic competitors" },
      { name: "Conversion advantage", beneficiary: "Business", description: "Personalized value moments hit at the right time for each user, improving free→paid conversion" },
    ],

    strengthMetrics: [
      { name: "Users with 3+ tours (rich profiles)", current: 2800, target12Months: 15000, target24Months: 50000, type: "leading" },
      { name: "Personalization impact on completion rate", current: "+5pp", target12Months: "+12pp", target24Months: "+18pp", type: "lagging" },
      { name: "D30 retention: personalized vs cold-start", current: "+3pp", target12Months: "+8pp", target24Months: "+15pp", type: "lagging" },
      { name: "Multi-museum users (%)", current: "18%", target12Months: "30%", target24Months: "45%", type: "leading" },
      { name: "Avg satisfaction score: tour 1 vs tour 5", current: "3.8 vs 4.2", target12Months: "3.9 vs 4.6", target24Months: "4.0 vs 4.8", type: "lagging" },
    ],

    investmentPlan: [
      { initiative: "Preference Model V2", phase: "0-90d", description: "Upgrade from rule-based to ML preference model using behavioral signals", expectedImpact: "Personalization impact +3pp completion" },
      { initiative: "Cross-Museum Profile", phase: "3-6m", description: "User preferences learned at Museum A apply at Museum B — portable personalization", expectedImpact: "Eliminate cold-start for returning users at new museums" },
      { initiative: "Collaborative Filtering", phase: "6-12m", description: "Use aggregate preference patterns to improve first-tour experience for new users", expectedImpact: "Cold-start completion rate +5pp" },
      { initiative: "Personalized Recommendations", phase: "12-18m", description: "Recommend next museum/tour based on user's preference profile and location", expectedImpact: "Multi-museum usage +10pp" },
    ],

    erosionRisks: [
      { risk: "Google builds personalization on top of their user graph (knows everything about users)", probability: "medium", impact: "high", mitigation: "Our data is museum-SPECIFIC (pace at artwork, question depth) — Google's general data doesn't capture this" },
      { risk: "Privacy regulations (GDPR, CCPA) restrict behavioral data collection", probability: "medium", impact: "medium", mitigation: "Consent-first architecture; personalization works with on-device ML too" },
      { risk: "Foundation models get so good that cold-start narration is 'good enough'", probability: "low", impact: "medium", mitigation: "Personalization advantage shifts from 'quality' to 'delight' — emotional connection matters even when base quality is high" },
    ],

    replicationTimeYears: 2.5,
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get a moat by ID */
export function getMoat(id: MoatId): StrategicMoat | undefined {
  return STRATEGIC_MOATS.find((m) => m.id === id);
}

/** Get all moats sorted by maturity (least to most mature) */
export function getMoatsByMaturity(): StrategicMoat[] {
  const order: Record<MoatMaturity, number> = { nascent: 0, emerging: 1, established: 2, dominant: 3 };
  return [...STRATEGIC_MOATS].sort((a, b) => order[a.maturity] - order[b.maturity]);
}

/** Get all investments across all moats for a phase */
export function getMoatInvestmentsForPhase(phase: MoatInvestment["phase"]): Array<{ moat: string; investment: MoatInvestment }> {
  const results: Array<{ moat: string; investment: MoatInvestment }> = [];
  for (const m of STRATEGIC_MOATS) {
    for (const i of m.investmentPlan) {
      if (i.phase === phase) results.push({ moat: m.name, investment: i });
    }
  }
  return results;
}

/** Get all high-probability risks across all moats */
export function getHighProbabilityRisks(): Array<{ moat: string; risk: MoatRisk }> {
  const results: Array<{ moat: string; risk: MoatRisk }> = [];
  for (const m of STRATEGIC_MOATS) {
    for (const r of m.erosionRisks) {
      if (r.probability === "high") results.push({ moat: m.name, risk: r });
    }
  }
  return results;
}

/** Calculate average replication time across all moats */
export function averageReplicationTime(): number {
  const total = STRATEGIC_MOATS.reduce((sum, m) => sum + m.replicationTimeYears, 0);
  return Math.round((total / STRATEGIC_MOATS.length) * 10) / 10;
}
