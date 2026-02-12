/**
 * =============================================================================
 * 12-MONTH GTM OPERATING PLAN — Market dominance roadmap (B2B2C)
 * =============================================================================
 *
 * Strategic timeline: March 2026 → February 2027
 *
 * QUARTERLY STRUCTURE:
 *
 *   Q1 (Mar–May 2026)   FOUNDATION
 *     Land first 10 museums (Explore tier), prove unit economics,
 *     build case studies, hire first partnerships hire.
 *
 *   Q2 (Jun–Aug 2026)   TRACTION
 *     Convert 5 museums to Growth, launch city clusters (NYC, London),
 *     ship key integrations, achieve initial revenue milestones.
 *
 *   Q3 (Sep–Nov 2026)   SCALE
 *     Reach 50 museums, land first Enterprise deal, launch partner
 *     portal, prove cross-museum network effects, raise Series A.
 *
 *   Q4 (Dec 2026–Feb 2027)   DOMINANCE
 *     100 museums, 3 Enterprise deals, international expansion,
 *     museum association partnerships, category leadership.
 *
 * RESOURCE MODEL:
 *
 *   Team scales from 8 (current) → 25 over 12 months.
 *   Key hires: Head of Partnerships, 2 CSMs, Content Lead,
 *   Growth Marketer, 2 Engineers, Sales Development.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type QuarterId = "Q1_2026" | "Q2_2026" | "Q3_2026" | "Q4_2026";

export interface Quarter {
  id: QuarterId;
  name: string;
  theme: string;
  dateRange: { start: string; end: string };
  objectives: Objective[];
  keyResults: KeyResult[];
  milestones: Milestone[];
  hires: HirePlan[];
  risks: Risk[];
}

export interface Objective {
  id: string;
  title: string;
  description: string;
  owner: string;
  category: "partnerships" | "product" | "revenue" | "team" | "brand";
}

export interface KeyResult {
  id: string;
  objectiveId: string;
  description: string;
  metric: string;
  baseline: number;
  target: number;
  unit: string;
  /** Current value (updated as we progress) */
  current: number;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  targetDate: string;
  /** Dependencies on other milestones */
  dependsOn: string[];
  owner: string;
  status: "not_started" | "in_progress" | "completed" | "at_risk" | "missed";
  category: "partnerships" | "product" | "revenue" | "team" | "brand";
}

export interface HirePlan {
  role: string;
  level: string;
  startDate: string;
  rationale: string;
  /** Whether this hire is critical path */
  critical: boolean;
}

export interface Risk {
  id: string;
  description: string;
  probability: "low" | "medium" | "high";
  impact: "low" | "medium" | "high";
  mitigation: string;
}

export interface OperatingPlan {
  title: string;
  version: string;
  updatedAt: string;
  timeframe: { start: string; end: string };
  vision: string;
  mission: string;
  quarters: Quarter[];
  financialModel: FinancialModel;
  teamModel: TeamModel;
}

export interface FinancialModel {
  /** Monthly recurring revenue targets */
  mrrTargets: Array<{ month: string; b2bMRR: number; b2cMRR: number; totalMRR: number }>;
  /** Annual contract value pipeline */
  acvPipeline: Array<{ quarter: QuarterId; pipeline: number; closed: number; target: number }>;
  /** Key unit economics */
  unitEconomics: {
    b2cCAC: number;
    b2cLTV: number;
    b2cPayback: number;
    b2bCAC: number;
    b2bACV: number;
    b2bPayback: number;
    grossMarginPct: number;
  };
}

export interface TeamModel {
  current: TeamMember[];
  planned: HirePlan[];
  totalHeadcount: Array<{ quarter: QuarterId; count: number }>;
}

export interface TeamMember {
  role: string;
  startDate: string;
  department: "engineering" | "product" | "partnerships" | "content" | "marketing" | "ops";
}

// =============================================================================
// THE 12-MONTH OPERATING PLAN
// =============================================================================

export const OPERATING_PLAN: OperatingPlan = {
  title: "MuseStream Market Dominance Roadmap — B2B2C",
  version: "1.0.0",
  updatedAt: "2026-02-12",
  timeframe: { start: "2026-03-01", end: "2027-02-28" },

  vision: "Every museum visitor in the world has access to a brilliant, personalized guide that transforms how they experience art and culture.",

  mission: "Build the operating system for museum experiences — AI-powered, museum-approved, visitor-loved — that creates value for museums, visitors, and MuseStream simultaneously.",

  // ===========================================================================
  // Q1 — FOUNDATION (March–May 2026)
  // ===========================================================================
  quarters: [
    {
      id: "Q1_2026",
      name: "Q1 2026 — Foundation",
      theme: "Prove value, land lighthouse museums, build the GTM machine",
      dateRange: { start: "2026-03-01", end: "2026-05-31" },

      objectives: [
        {
          id: "Q1-O1",
          title: "Land 10 Explore partners",
          description: "Onboard 10 museums to the free Explore tier to prove value and build case studies.",
          owner: "Head of Partnerships",
          category: "partnerships",
        },
        {
          id: "Q1-O2",
          title: "Prove visitor engagement",
          description: "Demonstrate 2x engagement vs. traditional audio guides at pilot museums.",
          owner: "Product Lead",
          category: "product",
        },
        {
          id: "Q1-O3",
          title: "Build partnership playbook",
          description: "Document and operationalize the museum onboarding process for repeatable execution.",
          owner: "Head of Partnerships",
          category: "partnerships",
        },
        {
          id: "Q1-O4",
          title: "Hire foundational GTM team",
          description: "Bring on Head of Partnerships and first CSM.",
          owner: "CEO",
          category: "team",
        },
      ],

      keyResults: [
        { id: "Q1-KR1", objectiveId: "Q1-O1", description: "Museums onboarded to Explore tier", metric: "explore_museums", baseline: 0, target: 10, unit: "museums", current: 0 },
        { id: "Q1-KR2", objectiveId: "Q1-O1", description: "Outbound pipeline (museums contacted)", metric: "pipeline_contacted", baseline: 0, target: 50, unit: "museums", current: 0 },
        { id: "Q1-KR3", objectiveId: "Q1-O2", description: "Average tour completion rate at pilot museums", metric: "avg_completion_rate", baseline: 0, target: 60, unit: "%", current: 0 },
        { id: "Q1-KR4", objectiveId: "Q1-O2", description: "Visitor NPS at pilot museums", metric: "avg_nps", baseline: 0, target: 40, unit: "score", current: 0 },
        { id: "Q1-KR5", objectiveId: "Q1-O3", description: "Self-serve onboarding time (Explore)", metric: "onboard_days_explore", baseline: 30, target: 14, unit: "days", current: 30 },
        { id: "Q1-KR6", objectiveId: "Q1-O4", description: "GTM hires made", metric: "gtm_hires", baseline: 0, target: 2, unit: "hires", current: 0 },
      ],

      milestones: [
        { id: "M-Q1-01", title: "First museum goes live (Explore)", description: "First museum partner has visitors using MuseStream", targetDate: "2026-03-15", dependsOn: [], owner: "Partnerships", status: "not_started", category: "partnerships" },
        { id: "M-Q1-02", title: "Partner portal v1 shipped", description: "Self-serve portal for museum sign-up, data upload, and tour preview", targetDate: "2026-03-31", dependsOn: [], owner: "Engineering", status: "not_started", category: "product" },
        { id: "M-Q1-03", title: "Case study from first pilot", description: "Published case study with engagement data from first museum", targetDate: "2026-04-15", dependsOn: ["M-Q1-01"], owner: "Marketing", status: "not_started", category: "brand" },
        { id: "M-Q1-04", title: "Head of Partnerships starts", description: "First dedicated partnerships hire onboarded", targetDate: "2026-03-15", dependsOn: [], owner: "CEO", status: "not_started", category: "team" },
        { id: "M-Q1-05", title: "10th Explore museum live", description: "Reach 10 museums on Explore tier", targetDate: "2026-05-31", dependsOn: ["M-Q1-02"], owner: "Partnerships", status: "not_started", category: "partnerships" },
      ],

      hires: [
        { role: "Head of Partnerships", level: "Senior", startDate: "2026-03-15", rationale: "Own museum acquisition, build partner program, negotiate Growth/Enterprise deals", critical: true },
        { role: "Customer Success Manager", level: "Mid", startDate: "2026-04-01", rationale: "Own museum onboarding execution, drive engagement and satisfaction", critical: true },
      ],

      risks: [
        { id: "R-Q1-01", description: "Museum sales cycle is longer than expected (>6 weeks for Explore)", probability: "medium", impact: "high", mitigation: "Pre-qualify museums, offer to set up the pilot for them (concierge Explore), target museums already frustrated with current solution." },
        { id: "R-Q1-02", description: "Content quality at scale — tours for diverse collections may vary", probability: "medium", impact: "medium", mitigation: "Eval harness provides quality floor. Start with well-documented museums (Met, Tate, etc.)." },
      ],
    },

    // ===========================================================================
    // Q2 — TRACTION (June–August 2026)
    // ===========================================================================
    {
      id: "Q2_2026",
      name: "Q2 2026 — Traction",
      theme: "Convert pilots to paid, build city clusters, first revenue",
      dateRange: { start: "2026-06-01", end: "2026-08-31" },

      objectives: [
        {
          id: "Q2-O1",
          title: "Convert 5 museums to Growth tier",
          description: "Upgrade successful Explore pilots to paid Growth partnerships with 12-month contracts.",
          owner: "Head of Partnerships",
          category: "revenue",
        },
        {
          id: "Q2-O2",
          title: "Launch NYC cluster",
          description: "5+ museums in New York City — create cross-museum visitor experience and network effects.",
          owner: "Head of Partnerships",
          category: "partnerships",
        },
        {
          id: "Q2-O3",
          title: "Ship co-branding and analytics",
          description: "Deliver Growth tier features: co-branded landing pages, analytics dashboards, custom voices.",
          owner: "Product Lead",
          category: "product",
        },
        {
          id: "Q2-O4",
          title: "Reach $10K MRR",
          description: "Hit first meaningful revenue milestone from B2B platform fees and B2C subscriptions.",
          owner: "CEO",
          category: "revenue",
        },
      ],

      keyResults: [
        { id: "Q2-KR1", objectiveId: "Q2-O1", description: "Growth tier museum partners", metric: "growth_museums", baseline: 0, target: 5, unit: "museums", current: 0 },
        { id: "Q2-KR2", objectiveId: "Q2-O1", description: "Explore → Growth conversion rate", metric: "explore_to_growth_rate", baseline: 0, target: 50, unit: "%", current: 0 },
        { id: "Q2-KR3", objectiveId: "Q2-O2", description: "NYC cluster museums", metric: "nyc_museums", baseline: 0, target: 5, unit: "museums", current: 0 },
        { id: "Q2-KR4", objectiveId: "Q2-O3", description: "Co-branded landing pages live", metric: "cobranded_pages", baseline: 0, target: 5, unit: "pages", current: 0 },
        { id: "Q2-KR5", objectiveId: "Q2-O4", description: "Total MRR (B2B + B2C)", metric: "total_mrr_cents", baseline: 0, target: 1000000, unit: "cents", current: 0 },
        { id: "Q2-KR6", objectiveId: "Q2-O2", description: "Cross-museum visitors (visited 2+ museums)", metric: "cross_museum_visitors", baseline: 0, target: 100, unit: "visitors", current: 0 },
      ],

      milestones: [
        { id: "M-Q2-01", title: "First Growth contract signed", description: "First museum upgrades from Explore to Growth (12-month contract)", targetDate: "2026-06-15", dependsOn: ["M-Q1-05"], owner: "Partnerships", status: "not_started", category: "revenue" },
        { id: "M-Q2-02", title: "Analytics dashboard shipped", description: "Museum staff can view visitor engagement data in real-time", targetDate: "2026-06-30", dependsOn: ["M-Q1-02"], owner: "Engineering", status: "not_started", category: "product" },
        { id: "M-Q2-03", title: "Custom voice pipeline live", description: "Museums can select and preview custom voice personas", targetDate: "2026-07-15", dependsOn: [], owner: "Engineering", status: "not_started", category: "product" },
        { id: "M-Q2-04", title: "NYC cluster launched", description: "5 NYC museums live, cross-museum experience enabled", targetDate: "2026-08-15", dependsOn: ["M-Q2-01"], owner: "Partnerships", status: "not_started", category: "partnerships" },
        { id: "M-Q2-05", title: "$10K MRR reached", description: "Combined B2B platform fees and B2C subscriptions hit $10K MRR", targetDate: "2026-08-31", dependsOn: ["M-Q2-01"], owner: "CEO", status: "not_started", category: "revenue" },
      ],

      hires: [
        { role: "Content Lead", level: "Senior", startDate: "2026-06-01", rationale: "Own content quality across growing museum portfolio, scale content ops", critical: true },
        { role: "Growth Marketing Manager", level: "Mid", startDate: "2026-07-01", rationale: "Drive B2C acquisition and B2B inbound pipeline through content marketing", critical: false },
      ],

      risks: [
        { id: "R-Q2-01", description: "Explore → Growth conversion is lower than 50%", probability: "medium", impact: "high", mitigation: "Build ROI calculator, deliver engagement report at day 30, offer extended pilot for hesitant museums." },
        { id: "R-Q2-02", description: "Summer season reduces museum staff availability for onboarding", probability: "high", impact: "medium", mitigation: "Front-load onboarding work, offer asynchronous review process." },
      ],
    },

    // ===========================================================================
    // Q3 — SCALE (September–November 2026)
    // ===========================================================================
    {
      id: "Q3_2026",
      name: "Q3 2026 — Scale",
      theme: "Reach 50 museums, land Enterprise, prove network effects, raise capital",
      dateRange: { start: "2026-09-01", end: "2026-11-30" },

      objectives: [
        {
          id: "Q3-O1",
          title: "Reach 50 museum partners",
          description: "Scale to 50 museums across multiple cities and countries.",
          owner: "Head of Partnerships",
          category: "partnerships",
        },
        {
          id: "Q3-O2",
          title: "Close first Enterprise deal",
          description: "Land a top-25 global museum on Enterprise tier with white-label integration.",
          owner: "Head of Partnerships",
          category: "revenue",
        },
        {
          id: "Q3-O3",
          title: "Prove cross-museum network effects",
          description: "Demonstrate that multi-museum visitors have higher engagement and LTV.",
          owner: "Product Lead",
          category: "product",
        },
        {
          id: "Q3-O4",
          title: "Raise Series A",
          description: "Close $5-8M Series A based on traction data and market dominance trajectory.",
          owner: "CEO",
          category: "team",
        },
      ],

      keyResults: [
        { id: "Q3-KR1", objectiveId: "Q3-O1", description: "Total museum partners (all tiers)", metric: "total_museums", baseline: 15, target: 50, unit: "museums", current: 0 },
        { id: "Q3-KR2", objectiveId: "Q3-O1", description: "Cities with 3+ museums", metric: "city_clusters", baseline: 1, target: 4, unit: "cities", current: 0 },
        { id: "Q3-KR3", objectiveId: "Q3-O2", description: "Enterprise deals in pipeline", metric: "enterprise_pipeline", baseline: 0, target: 5, unit: "deals", current: 0 },
        { id: "Q3-KR4", objectiveId: "Q3-O2", description: "Enterprise deals closed", metric: "enterprise_closed", baseline: 0, target: 1, unit: "deals", current: 0 },
        { id: "Q3-KR5", objectiveId: "Q3-O3", description: "Multi-museum subscriber LTV premium vs. single-museum", metric: "multi_museum_ltv_premium", baseline: 0, target: 40, unit: "%", current: 0 },
        { id: "Q3-KR6", objectiveId: "Q3-O4", description: "Series A closed", metric: "series_a_closed", baseline: 0, target: 1, unit: "boolean", current: 0 },
        { id: "Q3-KR7", objectiveId: "Q3-O1", description: "Total MRR", metric: "total_mrr_cents", baseline: 1000000, target: 5000000, unit: "cents", current: 0 },
      ],

      milestones: [
        { id: "M-Q3-01", title: "Partner portal v2 (self-serve Growth onboarding)", description: "Growth tier museums can self-serve 80% of onboarding", targetDate: "2026-09-15", dependsOn: ["M-Q2-02"], owner: "Engineering", status: "not_started", category: "product" },
        { id: "M-Q3-02", title: "London cluster launched", description: "5+ London museums live (Tate, British Museum, V&A, etc.)", targetDate: "2026-09-30", dependsOn: [], owner: "Partnerships", status: "not_started", category: "partnerships" },
        { id: "M-Q3-03", title: "First Enterprise LOI signed", description: "Letter of intent with top-25 global museum", targetDate: "2026-10-15", dependsOn: [], owner: "Partnerships", status: "not_started", category: "revenue" },
        { id: "M-Q3-04", title: "50th museum partner", description: "Reach 50 museums across all tiers", targetDate: "2026-11-15", dependsOn: ["M-Q3-01"], owner: "Partnerships", status: "not_started", category: "partnerships" },
        { id: "M-Q3-05", title: "Series A term sheet", description: "Signed term sheet for $5-8M Series A", targetDate: "2026-11-30", dependsOn: ["M-Q3-04"], owner: "CEO", status: "not_started", category: "team" },
      ],

      hires: [
        { role: "Customer Success Manager #2", level: "Mid", startDate: "2026-09-01", rationale: "Scale CSM capacity for growing Growth portfolio and Enterprise onboarding", critical: true },
        { role: "Full-Stack Engineer", level: "Senior", startDate: "2026-09-15", rationale: "Build partner portal, museum analytics dashboard, integrations", critical: true },
        { role: "Sales Development Representative", level: "Junior", startDate: "2026-10-01", rationale: "Generate outbound pipeline for museum partnerships", critical: false },
      ],

      risks: [
        { id: "R-Q3-01", description: "Enterprise sales cycle extends beyond quarter (>3 months)", probability: "high", impact: "medium", mitigation: "Start Enterprise pipeline in Q2, offer pilot-to-contract path, engage at museum conferences." },
        { id: "R-Q3-02", description: "Content quality degrades at scale (50 museums)", probability: "medium", impact: "high", mitigation: "Eval harness provides automated quality floor, Content Lead owns quality across portfolio." },
        { id: "R-Q3-03", description: "Series A fundraise takes longer than expected", probability: "medium", impact: "high", mitigation: "Start investor conversations in Q2, have bridge plan ready, keep burn rate low until close." },
      ],
    },

    // ===========================================================================
    // Q4 — DOMINANCE (December 2026 – February 2027)
    // ===========================================================================
    {
      id: "Q4_2026",
      name: "Q4 2026 — Dominance",
      theme: "100 museums, international expansion, category leadership",
      dateRange: { start: "2026-12-01", end: "2027-02-28" },

      objectives: [
        {
          id: "Q4-O1",
          title: "Reach 100 museum partners",
          description: "Scale to 100 museums globally, establishing MuseStream as the default platform.",
          owner: "Head of Partnerships",
          category: "partnerships",
        },
        {
          id: "Q4-O2",
          title: "Close 3 Enterprise deals",
          description: "Land 3 top-tier museums on Enterprise with full white-label integrations.",
          owner: "Head of Partnerships",
          category: "revenue",
        },
        {
          id: "Q4-O3",
          title: "International expansion",
          description: "Launch in 3+ countries beyond US/UK. Museum association partnerships.",
          owner: "Head of Partnerships",
          category: "partnerships",
        },
        {
          id: "Q4-O4",
          title: "Reach $50K MRR",
          description: "Hit $50K MRR run-rate combining B2B and B2C revenue.",
          owner: "CEO",
          category: "revenue",
        },
        {
          id: "Q4-O5",
          title: "Establish category leadership",
          description: "Be recognized as the leading AI museum tour platform through press, conference presence, and industry awards.",
          owner: "Marketing",
          category: "brand",
        },
      ],

      keyResults: [
        { id: "Q4-KR1", objectiveId: "Q4-O1", description: "Total museum partners", metric: "total_museums", baseline: 50, target: 100, unit: "museums", current: 0 },
        { id: "Q4-KR2", objectiveId: "Q4-O2", description: "Enterprise deals closed", metric: "enterprise_closed", baseline: 1, target: 3, unit: "deals", current: 0 },
        { id: "Q4-KR3", objectiveId: "Q4-O3", description: "Countries with active museums", metric: "active_countries", baseline: 2, target: 5, unit: "countries", current: 0 },
        { id: "Q4-KR4", objectiveId: "Q4-O4", description: "Total MRR", metric: "total_mrr_cents", baseline: 5000000, target: 5000000, unit: "cents", current: 0 },
        { id: "Q4-KR5", objectiveId: "Q4-O5", description: "Press mentions in industry publications", metric: "press_mentions", baseline: 0, target: 10, unit: "articles", current: 0 },
        { id: "Q4-KR6", objectiveId: "Q4-O3", description: "Museum association partnerships", metric: "association_partnerships", baseline: 0, target: 2, unit: "partnerships", current: 0 },
        { id: "Q4-KR7", objectiveId: "Q4-O1", description: "Total monthly active visitors across all museums", metric: "monthly_active_visitors", baseline: 10000, target: 50000, unit: "visitors", current: 0 },
      ],

      milestones: [
        { id: "M-Q4-01", title: "First Enterprise go-live", description: "First Enterprise museum live with white-label, ticketing integration", targetDate: "2026-12-15", dependsOn: ["M-Q3-03"], owner: "Engineering", status: "not_started", category: "revenue" },
        { id: "M-Q4-02", title: "Paris cluster launched", description: "5+ Paris museums live (Louvre, Musée d'Orsay, etc.)", targetDate: "2027-01-15", dependsOn: ["M-Q3-02"], owner: "Partnerships", status: "not_started", category: "partnerships" },
        { id: "M-Q4-03", title: "Museum association partnership", description: "Partnership with AAM (American Alliance of Museums) or equivalent", targetDate: "2027-01-31", dependsOn: [], owner: "Partnerships", status: "not_started", category: "brand" },
        { id: "M-Q4-04", title: "100th museum partner", description: "Reach 100 museums globally", targetDate: "2027-02-15", dependsOn: ["M-Q3-04"], owner: "Partnerships", status: "not_started", category: "partnerships" },
        { id: "M-Q4-05", title: "Conference keynote or award", description: "Present at MuseumNext, MCN, or AAM conference; or receive industry award", targetDate: "2027-02-28", dependsOn: ["M-Q4-03"], owner: "Marketing", status: "not_started", category: "brand" },
      ],

      hires: [
        { role: "Enterprise Account Executive", level: "Senior", startDate: "2026-12-01", rationale: "Dedicated Enterprise sales for top-tier museums globally", critical: true },
        { role: "Full-Stack Engineer #2", level: "Mid", startDate: "2027-01-01", rationale: "Scale engineering for Enterprise integrations and partner portal", critical: false },
        { role: "International Partnerships Manager", level: "Mid", startDate: "2027-01-15", rationale: "Own expansion into European museum market", critical: true },
        { role: "Sales Development Representative #2", level: "Junior", startDate: "2027-02-01", rationale: "Outbound capacity for growing pipeline", critical: false },
      ],

      risks: [
        { id: "R-Q4-01", description: "International expansion slowed by GDPR/localization complexity", probability: "medium", impact: "medium", mitigation: "Start GDPR compliance in Q2, localize content pipeline early, hire international partnerships manager." },
        { id: "R-Q4-02", description: "Competitor raises large round and undercuts pricing", probability: "low", impact: "high", mitigation: "Moats (quality, reliability, data) matter more than price. Focus on value delivery, not price competition." },
        { id: "R-Q4-03", description: "100 museum target requires higher than expected conversion rates", probability: "medium", impact: "medium", mitigation: "Diversify acquisition channels (inbound, associations, referrals), lower friction for Explore onboarding." },
      ],
    },
  ],

  // ===========================================================================
  // FINANCIAL MODEL
  // ===========================================================================
  financialModel: {
    mrrTargets: [
      { month: "2026-03", b2bMRR: 0, b2cMRR: 500, totalMRR: 500 },
      { month: "2026-04", b2bMRR: 0, b2cMRR: 1500, totalMRR: 1500 },
      { month: "2026-05", b2bMRR: 0, b2cMRR: 3000, totalMRR: 3000 },
      { month: "2026-06", b2bMRR: 2495, b2cMRR: 4000, totalMRR: 6495 },
      { month: "2026-07", b2bMRR: 4990, b2cMRR: 5500, totalMRR: 10490 },
      { month: "2026-08", b2bMRR: 7485, b2cMRR: 7500, totalMRR: 14985 },
      { month: "2026-09", b2bMRR: 12475, b2cMRR: 10000, totalMRR: 22475 },
      { month: "2026-10", b2bMRR: 17465, b2cMRR: 13000, totalMRR: 30465 },
      { month: "2026-11", b2bMRR: 22455, b2cMRR: 17000, totalMRR: 39455 },
      { month: "2026-12", b2bMRR: 27445, b2cMRR: 22000, totalMRR: 49445 },
      { month: "2027-01", b2bMRR: 32435, b2cMRR: 28000, totalMRR: 60435 },
      { month: "2027-02", b2bMRR: 37425, b2cMRR: 35000, totalMRR: 72425 },
    ],
    acvPipeline: [
      { quarter: "Q1_2026", pipeline: 0, closed: 0, target: 0 },
      { quarter: "Q2_2026", pipeline: 150000, closed: 60000, target: 50000 },
      { quarter: "Q3_2026", pipeline: 500000, closed: 200000, target: 150000 },
      { quarter: "Q4_2026", pipeline: 1200000, closed: 500000, target: 400000 },
    ],
    unitEconomics: {
      b2cCAC: 800,       // $8 CAC for consumer
      b2cLTV: 4200,      // $42 LTV (8.4 month avg lifetime * $4.99)
      b2cPayback: 2,     // 2 months
      b2bCAC: 300000,    // $3,000 CAC for museum partner
      b2bACV: 800000,    // $8,000 avg ACV (blended Growth + Enterprise)
      b2bPayback: 5,     // 5 months
      grossMarginPct: 78, // 78% gross margin (AI + TTS costs are primary COGS)
    },
  },

  // ===========================================================================
  // TEAM MODEL
  // ===========================================================================
  teamModel: {
    current: [
      { role: "CEO / Founder", startDate: "2025-01-01", department: "ops" },
      { role: "CTO / Co-Founder", startDate: "2025-01-01", department: "engineering" },
      { role: "Senior Engineer", startDate: "2025-06-01", department: "engineering" },
      { role: "Full-Stack Engineer", startDate: "2025-09-01", department: "engineering" },
      { role: "Product Designer", startDate: "2025-09-01", department: "product" },
      { role: "Content Specialist", startDate: "2025-10-01", department: "content" },
      { role: "DevOps / Infrastructure", startDate: "2025-11-01", department: "engineering" },
      { role: "Marketing Associate", startDate: "2026-01-01", department: "marketing" },
    ],
    planned: [
      { role: "Head of Partnerships", level: "Senior", startDate: "2026-03-15", rationale: "Lead museum acquisition", critical: true },
      { role: "Customer Success Manager", level: "Mid", startDate: "2026-04-01", rationale: "Museum onboarding and success", critical: true },
      { role: "Content Lead", level: "Senior", startDate: "2026-06-01", rationale: "Scale content quality", critical: true },
      { role: "Growth Marketing Manager", level: "Mid", startDate: "2026-07-01", rationale: "B2C and B2B inbound", critical: false },
      { role: "Customer Success Manager #2", level: "Mid", startDate: "2026-09-01", rationale: "CSM capacity for Growth/Enterprise", critical: true },
      { role: "Full-Stack Engineer", level: "Senior", startDate: "2026-09-15", rationale: "Partner portal and integrations", critical: true },
      { role: "Sales Development Representative", level: "Junior", startDate: "2026-10-01", rationale: "Outbound pipeline", critical: false },
      { role: "Enterprise Account Executive", level: "Senior", startDate: "2026-12-01", rationale: "Enterprise sales", critical: true },
      { role: "Full-Stack Engineer #2", level: "Mid", startDate: "2027-01-01", rationale: "Engineering scale", critical: false },
      { role: "International Partnerships Manager", level: "Mid", startDate: "2027-01-15", rationale: "European expansion", critical: true },
      { role: "Sales Development Representative #2", level: "Junior", startDate: "2027-02-01", rationale: "Pipeline capacity", critical: false },
    ],
    totalHeadcount: [
      { quarter: "Q1_2026", count: 10 },
      { quarter: "Q2_2026", count: 12 },
      { quarter: "Q3_2026", count: 15 },
      { quarter: "Q4_2026", count: 19 },
    ],
  },
};

// =============================================================================
// HELPERS
// =============================================================================

export function getQuarter(id: QuarterId): Quarter {
  const q = OPERATING_PLAN.quarters.find((q) => q.id === id);
  if (!q) throw new Error(`Quarter ${id} not found`);
  return q;
}

export function getAllMilestones(): Milestone[] {
  return OPERATING_PLAN.quarters.flatMap((q) => q.milestones);
}

export function getMilestoneDependencies(milestoneId: string): Milestone[] {
  const milestone = getAllMilestones().find((m) => m.id === milestoneId);
  if (!milestone) return [];
  return milestone.dependsOn
    .map((depId) => getAllMilestones().find((m) => m.id === depId))
    .filter((m): m is Milestone => m !== undefined);
}

export function getAllKeyResults(): KeyResult[] {
  return OPERATING_PLAN.quarters.flatMap((q) => q.keyResults);
}

export function getAllRisks(): Risk[] {
  return OPERATING_PLAN.quarters.flatMap((q) => q.risks);
}

export function getHighRisks(): Risk[] {
  return getAllRisks().filter(
    (r) => r.probability === "high" || r.impact === "high",
  );
}

export function getAllHires(): HirePlan[] {
  return OPERATING_PLAN.teamModel.planned;
}

export function getCriticalHires(): HirePlan[] {
  return getAllHires().filter((h) => h.critical);
}

/** Compute plan progress as % of milestones completed */
export function computePlanProgress(): {
  total: number;
  completed: number;
  atRisk: number;
  progressPct: number;
} {
  const all = getAllMilestones();
  const completed = all.filter((m) => m.status === "completed").length;
  const atRisk = all.filter((m) => m.status === "at_risk" || m.status === "missed").length;

  return {
    total: all.length,
    completed,
    atRisk,
    progressPct: all.length > 0 ? Math.round((completed / all.length) * 100) : 0,
  };
}
