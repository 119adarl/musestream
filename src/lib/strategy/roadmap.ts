/**
 * =============================================================================
 * PHASED ROADMAP — 0-90 days, 3-6 months, 6-12 months, 12-18 months
 * =============================================================================
 *
 * Each phase has:
 *   - THEME: What this phase is about (one sentence)
 *   - MILESTONES: Measurable outcomes that mark phase completion
 *   - INITIATIVES: Concrete work items linked to battlegrounds and moats
 *   - DEPENDENCIES: What must be true before this phase succeeds
 *   - RISKS: Phase-specific risks and mitigations
 *   - RESOURCE NEEDS: Headcount, budget, external dependencies
 *
 * ROADMAP PHILOSOPHY:
 *   Phase 1 (0-90d): Prove quality wins. Nail factuality, complete
 *                     ongoing battleground gaps, build partner confidence.
 *   Phase 2 (3-6m):  Scale what works. Regional density, family mode
 *                     expansion, group tours V2.
 *   Phase 3 (6-12m): Build moats. Knowledge graph, personalization ML,
 *                     accessibility certification, education market.
 *   Phase 4 (12-18m): Expand geography. Asia/Latam markets, data
 *                      licensing, platform ecosystem.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type RoadmapPhaseId = "phase_1" | "phase_2" | "phase_3" | "phase_4";

export interface RoadmapPhase {
  id: RoadmapPhaseId;
  name: string;
  timeframe: string;
  theme: string;
  /** One-paragraph strategic context */
  context: string;
  milestones: Milestone[];
  initiatives: RoadmapInitiative[];
  dependencies: string[];
  risks: PhaseRisk[];
  resourceNeeds: ResourceNeeds;
}

export interface Milestone {
  id: string;
  name: string;
  description: string;
  /** Measurable target */
  target: string;
  /** Which moat or battleground this serves */
  strategicLink: string;
  /** Is this a go/no-go milestone for the next phase? */
  gatingMilestone: boolean;
}

export interface RoadmapInitiative {
  id: string;
  name: string;
  description: string;
  /** Linked battleground or moat */
  strategicLink: string;
  /** Engineering effort (weeks) */
  effortWeeks: number;
  /** Expected revenue impact (12-month) */
  revenueImpact: string;
  /** Expected moat impact */
  moatImpact: string;
  /** Team(s) involved */
  teams: string[];
  /** Key deliverables */
  deliverables: string[];
}

export interface PhaseRisk {
  risk: string;
  probability: "high" | "medium" | "low";
  impact: "high" | "medium" | "low";
  mitigation: string;
  /** Who owns this risk? */
  owner: string;
}

export interface ResourceNeeds {
  engineeringHeadcount: number;
  newHires: string[];
  externalBudget: string;
  keyPartnerDependencies: string[];
}

// =============================================================================
// ROADMAP PHASES
// =============================================================================

export const ROADMAP: RoadmapPhase[] = [
  // ══════════════════════════════════════════════════════════════
  // PHASE 1: 0-90 DAYS — "Prove Quality Wins"
  // ══════════════════════════════════════════════════════════════
  {
    id: "phase_1",
    name: "Prove Quality Wins",
    timeframe: "0-90 days",
    theme: "Nail factuality, close offline gaps, and sign 3 lighthouse museum partners that validate our quality thesis.",
    context: "The next 90 days determine whether MuseStream's quality-first strategy is viable. We must ship provenance V2, close the offline completion gap, demonstrate measurable quality superiority over Bloomberg Connects, and sign 3 NYC museums to reach cluster density. If we can't prove quality wins in 90 days with existing users and partners, we need to re-examine the thesis.",

    milestones: [
      { id: "m1_factuality", name: "Factuality Score 93%+", description: "Reach 93% factuality on eval suite (up from 89%)", target: "93%+ factuality eval score", strategicLink: "trust_factuality", gatingMilestone: true },
      { id: "m1_offline", name: "Offline Completion Parity", description: "Offline tour completion rate within 8% of online", target: "Offline gap < 8pp", strategicLink: "offline_resilience", gatingMilestone: false },
      { id: "m1_nyc_cluster", name: "NYC 5-Museum Cluster", description: "5 active museum partners in NYC metro area", target: "5 NYC partners", strategicLink: "partner_network", gatingMilestone: true },
      { id: "m1_preference_v2", name: "Preference Model V2 Shipped", description: "ML-based preference model replacing rule-based system", target: "Model in production", strategicLink: "personalization", gatingMilestone: false },
    ],

    initiatives: [
      { id: "r1_provenance_v2", name: "Provenance Engine V2", description: "Automated source linking for every factual claim. Every statement in narration traceable to a museum/scholarly source.", strategicLink: "data_provenance", effortWeeks: 8, revenueImpact: "Partner conversion: +2 museums from trust improvement", moatImpact: "Data moat: +3K verified source citations", teams: ["ai", "backend"], deliverables: ["Source attribution API", "Curator verification UI", "Provenance coverage report"] },
      { id: "r1_curator_review", name: "Curator Review Workflow", description: "Museum curators can review, flag, and approve AI narration before publication. Builds partner trust.", strategicLink: "trust_factuality", effortWeeks: 5, revenueImpact: "Removes #1 partner objection (AI trust)", moatImpact: "Partner moat: reduces time-to-trust for new partners", teams: ["product", "frontend"], deliverables: ["Review dashboard", "Approval workflow", "Curator notification system"] },
      { id: "r1_smart_prefetch", name: "Smart Pre-fetch + Progressive Download", description: "Geo-fenced auto-download + progressive loading. First 5 stops immediately, rest in background.", strategicLink: "offline_resilience", effortWeeks: 5, revenueImpact: "Completion rate +5pp → retention → revenue", moatImpact: "Table stakes (not moat, but enabler)", teams: ["mobile", "backend"], deliverables: ["Geo-fence download trigger", "Progressive download engine", "Offline metrics dashboard"] },
      { id: "r1_preference_ml", name: "Preference Model V2 (ML)", description: "Replace rule-based personalization with ML model using behavioral signals (pace, skips, replays, questions).", strategicLink: "personalization", effortWeeks: 8, revenueImpact: "Completion rate +3pp for returning users", moatImpact: "Personalization moat: foundation for compounding", teams: ["ai", "backend"], deliverables: ["ML model (deployed)", "A/B test vs rule-based", "Preference signal pipeline"] },
      { id: "r1_age_adaptive", name: "Age-Adaptive Family Narration", description: "Family mode narration adjusts vocabulary and tone for child age range (5-7, 8-11, 12-15).", strategicLink: "family_mode", effortWeeks: 4, revenueImpact: "Family segment tour starts +20%", moatImpact: "Personalization moat extension to family segment", teams: ["ai", "product"], deliverables: ["3 age-range narration profiles", "Family mode A/B test"] },
      { id: "r1_nyc_sales", name: "NYC Partner Sales Blitz", description: "Close 3 additional NYC museums (target: Guggenheim, Whitney, Brooklyn Museum).", strategicLink: "partner_network", effortWeeks: 0, revenueImpact: "$15K-30K new ARR from partner subscriptions", moatImpact: "Partner moat: NYC becomes first cluster city", teams: ["partnerships", "sales"], deliverables: ["3 signed partner contracts", "NYC case study deck"] },
    ],

    dependencies: [
      "Narration quality eval framework operational",
      "B2B partner dashboard live",
      "Mobile excellence offline infrastructure complete",
    ],

    risks: [
      { risk: "Factuality score improvement stalls below 93%", probability: "medium", impact: "high", mitigation: "Invest in larger eval dataset; add human-in-the-loop for edge cases", owner: "AI team lead" },
      { risk: "NYC museum sales cycle longer than 90 days", probability: "high", impact: "medium", mitigation: "Start with pilot agreements (not full contracts); offer free 90-day trial", owner: "Head of partnerships" },
      { risk: "Preference model V2 doesn't outperform rules in A/B test", probability: "medium", impact: "medium", mitigation: "Ensemble approach: ML + rules. Iterate on feature engineering.", owner: "ML engineer" },
    ],

    resourceNeeds: {
      engineeringHeadcount: 8,
      newHires: ["ML engineer (factuality/personalization)"],
      externalBudget: "$30K (eval datasets, user research, partner travel)",
      keyPartnerDependencies: ["Met Museum data API access", "Guggenheim pilot agreement"],
    },
  },

  // ══════════════════════════════════════════════════════════════
  // PHASE 2: 3-6 MONTHS — "Scale What Works"
  // ══════════════════════════════════════════════════════════════
  {
    id: "phase_2",
    name: "Scale What Works",
    timeframe: "3-6 months",
    theme: "Take Phase 1 wins and replicate: London/Paris clusters, group tours V2, family mode expansion, hallucination shield.",
    context: "Phase 1 proved quality wins in NYC. Phase 2 replicates the model internationally and expands our product lead. The key bet: regional cluster density is the growth flywheel. If London and Paris clusters work, we have a repeatable playbook. Group tours V2 and family expansion open two large underserved segments.",

    milestones: [
      { id: "m2_clusters", name: "3 Cluster Cities", description: "3+ museum partners in NYC, London, and Paris", target: "3 cities with 3+ partners", strategicLink: "partner_network", gatingMilestone: true },
      { id: "m2_factuality", name: "Factuality 96%+", description: "Hallucination shield + provenance → 96% factuality", target: "96%+ factuality eval score", strategicLink: "trust_factuality", gatingMilestone: false },
      { id: "m2_group_v2", name: "Group Tours V2 (20+ devices)", description: "Reliable group sync for 20+ devices on museum WiFi", target: "Group sync P99 reliability > 99%", strategicLink: "group_tours", gatingMilestone: false },
      { id: "m2_family_share", name: "Family Mode 25%+ of tours", description: "Family mode adoption reaches 25% of all tours", target: "25%+ family mode share", strategicLink: "family_mode", gatingMilestone: false },
    ],

    initiatives: [
      { id: "r2_hallucination_shield", name: "Hallucination Detection Shield", description: "Real-time confidence scoring. Uncertain claims softened or omitted. Visible confidence indicators for curators.", strategicLink: "trust_factuality", effortWeeks: 10, revenueImpact: "Zero factuality incidents → partner trust", moatImpact: "Data moat: confidence model is proprietary", teams: ["ai", "backend"], deliverables: ["Confidence scoring model", "Hedging language templates", "Curator confidence dashboard"] },
      { id: "r2_london_paris", name: "London + Paris Partner Expansion", description: "Sign 3+ museums in each city. Leverage NYC case study and factuality track record.", strategicLink: "partner_network", effortWeeks: 0, revenueImpact: "$40K-80K new ARR", moatImpact: "Partner moat: 3 cluster cities", teams: ["partnerships"], deliverables: ["6+ new partner contracts", "Localized French/UK case studies"] },
      { id: "r2_group_v2", name: "Group Sync V2 + Guide Mode", description: "Reliable 20-device sync. Leader device controls pace and can spotlight content.", strategicLink: "group_tours", effortWeeks: 12, revenueImpact: "New B2B group license revenue stream", moatImpact: "No competitor replication for 18+ months", teams: ["backend", "mobile", "product"], deliverables: ["20-device stress test passing", "Guide leader mode UI", "Group analytics dashboard"] },
      { id: "r2_scavenger_hunts", name: "Museum Scavenger Hunts + Rewards", description: "Interactive family challenges. Kids earn badges across museum visits.", strategicLink: "family_mode", effortWeeks: 8, revenueImpact: "Family segment retention +6pp", moatImpact: "Personalization moat: family preference data", teams: ["product", "frontend", "ai"], deliverables: ["Scavenger hunt engine", "Badge/reward system", "3 museum scavenger hunts"] },
      { id: "r2_trust_badge", name: "Museum-Verified Trust Badge", description: "Visible badge on curator-approved tours. Marketing asset for partners.", strategicLink: "trust_factuality", effortWeeks: 2, revenueImpact: "Conversion uplift from trust signal", moatImpact: "Brand moat: trust perception", teams: ["product", "design"], deliverables: ["Badge design system", "Badge display on tour cards", "Partner marketing kit"] },
      { id: "r2_cross_museum", name: "Cross-Museum Preference Profile", description: "User preferences learned at Museum A apply at Museum B.", strategicLink: "personalization", effortWeeks: 6, revenueImpact: "Multi-museum user retention +4pp", moatImpact: "Personalization moat: cross-venue advantage", teams: ["ai", "backend"], deliverables: ["Portable preference model", "Cold-start elimination for returning users"] },
    ],

    dependencies: [
      "Phase 1 milestones met (factuality 93%, NYC 5 partners, preference V2)",
      "i18n framework supports French",
      "Reliability system handles 20-device group sync",
    ],

    risks: [
      { risk: "European museum sales cycle is 2x slower than US", probability: "high", impact: "medium", mitigation: "Partner with museum associations (ICOM Europe) for warm introductions", owner: "Head of partnerships" },
      { risk: "Group sync unreliable on museum WiFi (latency/bandwidth)", probability: "medium", impact: "high", mitigation: "Offline-first group sync with eventual consistency; test on real museum networks", owner: "Engineering lead" },
      { risk: "Family mode doesn't drive retention (one-time novelty)", probability: "medium", impact: "medium", mitigation: "Reward system creates cross-visit retention loop; measure family D30 closely", owner: "Product lead" },
    ],

    resourceNeeds: {
      engineeringHeadcount: 10,
      newHires: ["Backend engineer (real-time sync)", "Children's content specialist (contract)"],
      externalBudget: "$60K (conference sponsorships, family user research, European travel)",
      keyPartnerDependencies: ["Tate Modern pilot", "Louvre pilot", "National Gallery London"],
    },
  },

  // ══════════════════════════════════════════════════════════════
  // PHASE 3: 6-12 MONTHS — "Build Moats"
  // ══════════════════════════════════════════════════════════════
  {
    id: "phase_3",
    name: "Build Moats",
    timeframe: "6-12 months",
    theme: "Deepen all three strategic moats: knowledge graph, accessibility certification, education market entry, collaborative filtering.",
    context: "With quality proven and regional clusters growing, Phase 3 focuses on MOAT DEPTH. The knowledge graph becomes a proprietary asset. Accessibility certification unlocks government/institutional procurement. Education packages open the school field trip market. Collaborative filtering makes the cold-start experience good enough that new users convert at higher rates.",

    milestones: [
      { id: "m3_knowledge_graph", name: "Knowledge Graph (50K+ artworks)", description: "Connected knowledge graph with 50K+ artworks and cross-references", target: "50K artworks in knowledge graph", strategicLink: "data_provenance", gatingMilestone: false },
      { id: "m3_a11y_cert", name: "WCAG AAA Certification", description: "Independent accessibility certification", target: "WCAG 2.2 AAA certified", strategicLink: "accessibility", gatingMilestone: false },
      { id: "m3_education", name: "3 Education Partnerships", description: "School districts or education orgs using MuseStream for field trips", target: "3 education partnerships", strategicLink: "group_tours", gatingMilestone: false },
      { id: "m3_partners", name: "40 Active Partners", description: "Milestone: 40 museums across 4+ cities", target: "40 active museum partners", strategicLink: "partner_network", gatingMilestone: true },
    ],

    initiatives: [
      { id: "r3_knowledge_graph", name: "Museum Knowledge Graph", description: "Build interconnected graph: artwork → artist → period → movement → related works. Powers cross-tour recommendations and richer narration.", strategicLink: "data_provenance", effortWeeks: 12, revenueImpact: "Narration quality → retention → revenue", moatImpact: "Data moat: proprietary asset worth years to replicate", teams: ["ai", "backend", "data"], deliverables: ["Knowledge graph database", "Graph query API", "Narration enrichment pipeline"] },
      { id: "r3_a11y_cert", name: "Accessibility Certification + Partnerships", description: "Achieve WCAG 2.2 AAA. Partner with 3+ disability advocacy orgs.", strategicLink: "accessibility", effortWeeks: 8, revenueImpact: "Unlocks government/institutional procurement", moatImpact: "Brand trust: accessibility reference implementation", teams: ["frontend", "product", "qa"], deliverables: ["AAA certification", "Cognitive accessibility mode", "3 advocacy org endorsements"] },
      { id: "r3_edu_package", name: "Education Package", description: "Pre/post-visit curriculum, quiz mode, learning objectives. Sold as group license to school districts.", strategicLink: "group_tours", effortWeeks: 10, revenueImpact: "$50K+ ARR from education licenses", moatImpact: "Partner moat: museums promote to schools", teams: ["product", "ai", "partnerships"], deliverables: ["Curriculum materials for 10 museums", "Quiz mode", "Teacher dashboard"] },
      { id: "r3_collab_filter", name: "Collaborative Filtering", description: "Use aggregate preference patterns to improve first-tour personalization. New expert users benefit from 10K previous expert tours.", strategicLink: "personalization", effortWeeks: 8, revenueImpact: "New user completion +5pp → conversion", moatImpact: "Personalization moat: cold-start advantage from data scale", teams: ["ai", "backend"], deliverables: ["Collaborative filtering model", "A/B test results", "Cold-start improvement metrics"] },
      { id: "r3_offline_qa", name: "Offline Q&A (Cached)", description: "Cache common Q&A responses for top-50 artworks per museum. Works completely offline.", strategicLink: "offline_resilience", effortWeeks: 8, revenueImpact: "Engagement depth in poor-connectivity museums", moatImpact: "Data moat: proprietary Q&A dataset", teams: ["ai", "mobile"], deliverables: ["Q&A cache system", "Top-50 artworks cached per museum", "Offline Q&A metrics"] },
      { id: "r3_partner_referral", name: "Partner Referral Program", description: "Existing partners refer peer museums. Incentive: free tier upgrade for 3 months.", strategicLink: "partner_network", effortWeeks: 3, revenueImpact: "30% of new partners from referrals (lower CAC)", moatImpact: "Partner moat: organic growth loop", teams: ["partnerships", "product"], deliverables: ["Referral tracking system", "Partner incentive program", "Referral marketing materials"] },
    ],

    dependencies: [
      "Phase 2 milestones met (3 cluster cities, group V2, family 25%)",
      "Factuality score 96%+ (hallucination shield working)",
      "i18n framework supports Japanese for Phase 4 prep",
    ],

    risks: [
      { risk: "Knowledge graph quality insufficient for narration enrichment", probability: "medium", impact: "medium", mitigation: "Start with curated subsets (top 100 artworks per museum); expand gradually", owner: "AI team lead" },
      { risk: "Education market has long sales cycles (school year cadence)", probability: "high", impact: "medium", mitigation: "Target summer pilot programs; partner with museum education departments who have budget authority", owner: "Head of partnerships" },
      { risk: "Collaborative filtering has insufficient data (cold-start problem for the model itself)", probability: "medium", impact: "medium", mitigation: "Start with simple heuristics (audience-mode-based recommendations); graduate to ML", owner: "ML engineer" },
    ],

    resourceNeeds: {
      engineeringHeadcount: 12,
      newHires: ["Data engineer (knowledge graph)", "Accessibility consultant (part-time)"],
      externalBudget: "$80K (WCAG audit, education pilot, knowledge graph data sources)",
      keyPartnerDependencies: ["3+ education org pilots", "Accessibility advocacy org partnerships"],
    },
  },

  // ══════════════════════════════════════════════════════════════
  // PHASE 4: 12-18 MONTHS — "Expand & Defend"
  // ══════════════════════════════════════════════════════════════
  {
    id: "phase_4",
    name: "Expand & Defend",
    timeframe: "12-18 months",
    theme: "Geographic expansion (Asia, Latin America), data licensing, platform ecosystem, and defending moat positions against inevitable competitive response.",
    context: "With 40+ partners, 3+ moats deepening, and proven unit economics, Phase 4 expands the model internationally and explores platform economics. Tokyo/Seoul entry leverages i18n framework. Data licensing monetizes the knowledge graph. The competitive response from Bloomberg and Google will be visible by now — our moats must be deep enough to absorb it.",

    milestones: [
      { id: "m4_100_partners", name: "100 Museum Partners", description: "Global museum partner network", target: "100 active museum partners", strategicLink: "partner_network", gatingMilestone: false },
      { id: "m4_asia", name: "First Asian Cluster City", description: "3+ museums in Tokyo or Seoul", target: "Asian city with 3+ partners", strategicLink: "partner_network", gatingMilestone: false },
      { id: "m4_data_licensing", name: "Data Licensing Revenue", description: "First revenue from licensing cultural knowledge graph", target: "$50K+ from data licensing", strategicLink: "data_provenance", gatingMilestone: false },
      { id: "m4_market_share", name: "2.5% SOM Achieved", description: "Serviceable Obtainable Market share target", target: "2.5% market share", strategicLink: "partner_network", gatingMilestone: true },
    ],

    initiatives: [
      { id: "r4_asia_entry", name: "Asia Market Entry (Tokyo/Seoul)", description: "Leverage i18n framework for Japanese/Korean. Partner with 3+ museums per city.", strategicLink: "partner_network", effortWeeks: 6, revenueImpact: "$30K-60K new ARR from Asian partners", moatImpact: "Partner moat: first mover in Asian museum digital guides", teams: ["partnerships", "i18n", "product"], deliverables: ["Japanese/Korean localization", "3+ Asian partner contracts", "Asia market case study"] },
      { id: "r4_data_licensing", name: "Data Licensing Exploration", description: "License verified cultural knowledge graph to educational platforms, travel apps, and AI companies.", strategicLink: "data_provenance", effortWeeks: 4, revenueImpact: "$200K+ potential ARR", moatImpact: "Data moat monetization validates the asset", teams: ["business", "legal", "data"], deliverables: ["Data licensing terms", "API for licensed access", "2+ licensing agreements"] },
      { id: "r4_personalized_recs", name: "Personalized Museum Recommendations", description: "Recommend next museum/tour based on preference profile, location, and travel plans.", strategicLink: "personalization", effortWeeks: 8, revenueImpact: "Multi-museum usage +10pp", moatImpact: "Personalization moat: cross-venue recommendations unique to MuseStream", teams: ["ai", "product"], deliverables: ["Recommendation engine", "In-app recommendation surface", "Recommendation quality metrics"] },
      { id: "r4_latam_prep", name: "Latin America Market Preparation", description: "Spanish-first market entry: Mexico City, Buenos Aires, Bogota museum partnerships.", strategicLink: "partner_network", effortWeeks: 3, revenueImpact: "$20K-40K new ARR", moatImpact: "Partner moat: Spanish-speaking museum market", teams: ["partnerships", "i18n"], deliverables: ["Market assessment", "3 qualified leads per city"] },
      { id: "r4_defend", name: "Competitive Response Playbook", description: "Monitor and respond to Bloomberg/Google competitive moves. Pre-built responses for likely scenarios.", strategicLink: "trust_factuality", effortWeeks: 2, revenueImpact: "Retention defense", moatImpact: "All moats: proactive defense", teams: ["strategy", "product"], deliverables: ["Competitive response playbook", "Monthly competitive monitoring report", "War room process for urgent responses"] },
    ],

    dependencies: [
      "Phase 3 milestones met (40 partners, knowledge graph, AAA certification)",
      "Unit economics proven (CAC payback < 12 months)",
      "i18n framework supports Japanese and Korean",
    ],

    risks: [
      { risk: "Google launches in-person audio tour product (existential)", probability: "medium", impact: "high", mitigation: "Our moats (provenance, personalization, partner relationships) provide 2-3 year advantage. Accelerate moat deepening.", owner: "CEO" },
      { risk: "Asian museum market has different expectations (curation style, pricing)", probability: "high", impact: "medium", mitigation: "Extensive user research before launch; local advisory board", owner: "Head of product" },
      { risk: "Data licensing creates channel conflict with museum partners", probability: "medium", impact: "medium", mitigation: "Partners get veto on their data; licensing only aggregated/anonymized data", owner: "Head of partnerships" },
    ],

    resourceNeeds: {
      engineeringHeadcount: 14,
      newHires: ["Asia market BD lead", "Data partnerships manager"],
      externalBudget: "$120K (Asia travel, conference sponsorships, legal for data licensing)",
      keyPartnerDependencies: ["Tokyo National Museum pilot", "Korean National Museum of Modern Art"],
    },
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get a roadmap phase by ID */
export function getPhase(id: RoadmapPhaseId): RoadmapPhase | undefined {
  return ROADMAP.find((p) => p.id === id);
}

/** Get all gating milestones for a phase */
export function getGatingMilestones(phaseId: RoadmapPhaseId): Milestone[] {
  const phase = ROADMAP.find((p) => p.id === phaseId);
  return phase?.milestones.filter((m) => m.gatingMilestone) ?? [];
}

/** Calculate total engineering effort across all phases */
export function totalEffortWeeks(): number {
  return ROADMAP.reduce(
    (sum, phase) => sum + phase.initiatives.reduce((s, i) => s + i.effortWeeks, 0),
    0,
  );
}

/** Get all initiatives linked to a specific strategic area */
export function getInitiativesByStrategicLink(link: string): RoadmapInitiative[] {
  return ROADMAP.flatMap((p) => p.initiatives.filter((i) => i.strategicLink === link));
}

/** Get all high-probability risks across all phases */
export function getAllHighRisks(): Array<{ phase: string; risk: PhaseRisk }> {
  return ROADMAP.flatMap((p) =>
    p.risks.filter((r) => r.probability === "high").map((r) => ({ phase: p.name, risk: r })),
  );
}

/** Check if a phase is ready to start (all dependencies listed) */
export function listPhaseDependencies(phaseId: RoadmapPhaseId): string[] {
  const phase = ROADMAP.find((p) => p.id === phaseId);
  return phase?.dependencies ?? [];
}

/** Get headcount ramp across phases */
export function getHeadcountRamp(): Array<{ phase: string; headcount: number; newHires: string[] }> {
  return ROADMAP.map((p) => ({
    phase: p.name,
    headcount: p.resourceNeeds.engineeringHeadcount,
    newHires: p.resourceNeeds.newHires,
  }));
}
