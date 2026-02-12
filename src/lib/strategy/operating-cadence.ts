/**
 * =============================================================================
 * OPERATING CADENCE — Strategy review cycle and governance
 * =============================================================================
 *
 * Strategy without operating rhythm is just a document. This module defines:
 *
 *   1. REVIEW CADENCE     — Weekly, monthly, quarterly review meetings
 *   2. REPORTING TEMPLATES — What's covered in each review
 *   3. GOVERNANCE          — Decision rights and escalation paths
 *   4. COMPETITIVE WATCH   — How we monitor competitive moves
 *   5. ASSUMPTION TESTING  — How we validate/invalidate strategic assumptions
 *
 * PRINCIPLES:
 *   - Weekly reviews focus on EXECUTION (are initiatives on track?)
 *   - Monthly reviews focus on METRICS (are targets being hit?)
 *   - Quarterly reviews focus on STRATEGY (are we winning the right battles?)
 *   - Every review produces DECISIONS, not just discussion
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type ReviewCadence = "weekly" | "biweekly" | "monthly" | "quarterly";

export interface ReviewMeeting {
  id: string;
  name: string;
  cadence: ReviewCadence;
  /** Duration in minutes */
  durationMinutes: number;
  /** Who attends */
  attendees: ReviewAttendee[];
  /** Agenda sections */
  agenda: AgendaSection[];
  /** Expected outputs */
  outputs: string[];
  /** Decision authority this meeting has */
  decisionAuthority: string[];
  /** Preparation required */
  preparation: string[];
}

export interface ReviewAttendee {
  role: string;
  required: boolean;
  responsibility: string;
}

export interface AgendaSection {
  title: string;
  durationMinutes: number;
  description: string;
  /** Data sources for this section */
  dataSources: string[];
  /** Questions this section answers */
  keyQuestions: string[];
}

export interface GovernanceRule {
  id: string;
  domain: string;
  decision: string;
  decisionMaker: string;
  approvalRequired?: string;
  escalationPath: string;
  timeToDecision: string;
}

export interface CompetitiveWatchItem {
  id: string;
  competitor: string;
  signal: string;
  monitoringMethod: string;
  frequency: string;
  owner: string;
  /** What action to take if signal detected */
  responsePlaybook: string;
}

export interface AssumptionTest {
  assumptionId: string;
  testDescription: string;
  dataSource: string;
  evaluationFrequency: ReviewCadence;
  /** Who reviews the results */
  reviewer: string;
  /** What metrics to look at */
  metrics: string[];
  /** When to escalate */
  escalationTrigger: string;
}

// =============================================================================
// REVIEW CADENCE
// =============================================================================

export const REVIEW_MEETINGS: ReviewMeeting[] = [
  // ── Weekly Strategy Standup ───────────────────────────────
  {
    id: "weekly_strategy_standup",
    name: "Strategy Standup",
    cadence: "weekly",
    durationMinutes: 30,
    attendees: [
      { role: "CPO", required: true, responsibility: "Chair, resolve blockers" },
      { role: "Engineering Lead", required: true, responsibility: "Initiative status updates" },
      { role: "Head of Partnerships", required: true, responsibility: "Partner pipeline updates" },
      { role: "Growth Lead", required: false, responsibility: "Conversion metrics" },
    ],
    agenda: [
      {
        title: "Initiative Health Check",
        durationMinutes: 15,
        description: "RAG status for each active roadmap initiative. Focus on blockers and decisions needed.",
        dataSources: ["Project tracker", "Sprint board"],
        keyQuestions: [
          "Which initiatives are on track / at risk / blocked?",
          "What decisions are needed this week?",
          "Any cross-team dependencies to unblock?",
        ],
      },
      {
        title: "Competitive Pulse",
        durationMinutes: 5,
        description: "Quick scan of competitive moves detected this week.",
        dataSources: ["Competitive intel scraper", "App store monitoring", "Team observations"],
        keyQuestions: ["Any competitor launches or announcements?", "Any partner-related competitive activity?"],
      },
      {
        title: "Decisions & Actions",
        durationMinutes: 10,
        description: "Make decisions on raised issues. Assign owners and deadlines.",
        dataSources: [],
        keyQuestions: ["What decisions can we make now?", "What needs escalation to monthly review?"],
      },
    ],
    outputs: ["Updated initiative RAG status", "Decision log", "Blocker resolution actions"],
    decisionAuthority: ["Resource reallocation within a phase", "Initiative scope adjustments (< 2 weeks effort)", "Competitive response tactics"],
    preparation: ["Engineering lead updates project tracker", "Partnerships updates pipeline", "Competitive intel generates weekly digest"],
  },

  // ── Monthly Strategy Review ───────────────────────────────
  {
    id: "monthly_strategy_review",
    name: "Monthly Strategy Review",
    cadence: "monthly",
    durationMinutes: 90,
    attendees: [
      { role: "CEO", required: true, responsibility: "Strategic alignment, final decisions" },
      { role: "CPO", required: true, responsibility: "Product strategy, roadmap updates" },
      { role: "CTO", required: true, responsibility: "Technical feasibility, engineering capacity" },
      { role: "Head of Partnerships", required: true, responsibility: "Partner metrics and pipeline" },
      { role: "Growth Lead", required: true, responsibility: "Conversion and revenue metrics" },
      { role: "Head of AI", required: false, responsibility: "Quality and moat metrics" },
    ],
    agenda: [
      {
        title: "Target Scorecard",
        durationMinutes: 20,
        description: "Review all quantified targets against actual performance. RAG status for each.",
        dataSources: ["Analytics platform", "KPI dashboard", "Partner dashboard"],
        keyQuestions: [
          "Which targets are on/off track?",
          "Are our assumptions holding?",
          "Do we need to adjust any targets?",
        ],
      },
      {
        title: "Battleground Assessment",
        durationMinutes: 20,
        description: "Update competitive position in each must-win battleground.",
        dataSources: ["Competitive intel", "Feature matrix", "App store reviews"],
        keyQuestions: [
          "Are we widening or narrowing our lead in each battleground?",
          "Any new competitive threats?",
          "Should we reprioritize battlegrounds?",
        ],
      },
      {
        title: "Moat Health Check",
        durationMinutes: 15,
        description: "Are our moats getting deeper? Review moat metrics.",
        dataSources: ["Moat strength metrics", "Partner data", "Personalization analytics"],
        keyQuestions: [
          "Is the data flywheel accelerating?",
          "Is partner switching cost increasing?",
          "Is personalization creating measurable retention advantage?",
        ],
      },
      {
        title: "Assumption Validation",
        durationMinutes: 15,
        description: "Test strategic assumptions against real data. Flag any that are weakening.",
        dataSources: ["Assumption validation metrics"],
        keyQuestions: [
          "Are any assumptions violated?",
          "Should we trigger any kill criteria or pivot triggers?",
          "New assumptions to add based on learnings?",
        ],
      },
      {
        title: "Decisions & Next Month Focus",
        durationMinutes: 20,
        description: "Make strategic decisions. Set focus for next month.",
        dataSources: [],
        keyQuestions: [
          "Any initiatives to kill, pause, or accelerate?",
          "Resource reallocation needed?",
          "What's the single most important thing next month?",
        ],
      },
    ],
    outputs: [
      "Updated target scorecard",
      "Battleground position updates",
      "Kill/continue decisions on initiatives",
      "Next month's #1 priority",
      "Assumption validation status",
    ],
    decisionAuthority: [
      "Kill or pause any initiative",
      "Reallocate up to 20% of engineering capacity",
      "Adjust targets within ±20%",
      "Approve new hires for current phase",
    ],
    preparation: [
      "Analytics team prepares target scorecard 2 days before",
      "Competitive intel publishes monthly report 3 days before",
      "Each battleground owner prepares 1-page status update",
    ],
  },

  // ── Quarterly Strategy Off-site ───────────────────────────
  {
    id: "quarterly_strategy_offsite",
    name: "Quarterly Strategy Off-site",
    cadence: "quarterly",
    durationMinutes: 480, // full day
    attendees: [
      { role: "CEO", required: true, responsibility: "Vision and strategic direction" },
      { role: "CPO", required: true, responsibility: "Product strategy" },
      { role: "CTO", required: true, responsibility: "Technology strategy" },
      { role: "Head of Partnerships", required: true, responsibility: "Go-to-market strategy" },
      { role: "Growth Lead", required: true, responsibility: "Growth strategy" },
      { role: "Head of AI", required: true, responsibility: "AI/ML strategy" },
      { role: "Board advisor", required: false, responsibility: "External perspective" },
    ],
    agenda: [
      {
        title: "Phase Retrospective",
        durationMinutes: 60,
        description: "What worked, what didn't in the past quarter. Honest assessment of execution.",
        dataSources: ["All dashboards", "Team retrospective notes", "Customer feedback"],
        keyQuestions: [
          "Did we hit our gating milestones?",
          "What surprised us (positive and negative)?",
          "What should we do differently?",
        ],
      },
      {
        title: "Market & Competitive Landscape",
        durationMinutes: 60,
        description: "Deep dive on market evolution and competitive dynamics.",
        dataSources: ["Market sizing update", "Competitive report", "Partner feedback"],
        keyQuestions: [
          "Has the market opportunity changed?",
          "Any new competitors or adjacent threats?",
          "Are our moat assumptions still valid?",
        ],
      },
      {
        title: "Next Phase Planning",
        durationMinutes: 90,
        description: "Detailed planning for next quarter's phase. Milestones, initiatives, resourcing.",
        dataSources: ["Roadmap", "Resource availability", "Budget"],
        keyQuestions: [
          "Which initiatives from the roadmap are highest priority?",
          "Do we have the right team?",
          "What's the phase exit criteria?",
        ],
      },
      {
        title: "Pivot/Kill Decisions",
        durationMinutes: 60,
        description: "Evaluate all kill criteria and pivot triggers. Make hard decisions.",
        dataSources: ["Kill criteria evaluations", "Pivot trigger monitoring"],
        keyQuestions: [
          "Should we kill any active initiative?",
          "Are any pivot triggers approaching threshold?",
          "Is our overall strategic thesis still correct?",
        ],
      },
      {
        title: "18-Month Vision Update",
        durationMinutes: 60,
        description: "Refresh the 18-month vision based on what we've learned.",
        dataSources: ["All of the above"],
        keyQuestions: [
          "Is the endgame still the same?",
          "Do we need to update our moat thesis?",
          "What bets are we making for next quarter?",
        ],
      },
    ],
    outputs: [
      "Quarterly report for board/investors",
      "Updated 18-month roadmap",
      "Kill/continue decisions with rationale",
      "Hiring plan for next quarter",
      "Budget allocation update",
      "Updated strategic assumptions list",
    ],
    decisionAuthority: [
      "Fundamental strategy changes",
      "Phase gating decisions (proceed/hold)",
      "Major resource reallocation (>20% of engineering)",
      "New market entry decisions",
      "Pricing strategy changes",
    ],
    preparation: [
      "CPO prepares phase retrospective document (1 week before)",
      "Competitive intel prepares quarterly landscape report",
      "Finance prepares budget vs actual + burn rate",
      "Each moat owner prepares moat health deep-dive",
    ],
  },
];

// =============================================================================
// GOVERNANCE RULES
// =============================================================================

export const GOVERNANCE_RULES: GovernanceRule[] = [
  { id: "gov_kill_initiative", domain: "Initiatives", decision: "Kill or pause a roadmap initiative", decisionMaker: "CPO", approvalRequired: "CEO (if > 10 eng-weeks invested)", escalationPath: "Monthly review → CEO", timeToDecision: "1 week" },
  { id: "gov_new_market", domain: "Market Entry", decision: "Enter a new geographic market", decisionMaker: "CEO", approvalRequired: "Board (if requires > $50K investment)", escalationPath: "Quarterly off-site → Board", timeToDecision: "1 month" },
  { id: "gov_partner_tier1", domain: "Partnerships", decision: "Sign a Tier 1 museum partner (custom terms)", decisionMaker: "Head of Partnerships", approvalRequired: "CEO (if revenue share or exclusivity)", escalationPath: "Weekly standup → CEO", timeToDecision: "48 hours" },
  { id: "gov_pricing_change", domain: "Pricing", decision: "Change B2C pricing tiers or B2B rates", decisionMaker: "Growth Lead + CPO", approvalRequired: "CEO", escalationPath: "Monthly review → CEO", timeToDecision: "2 weeks" },
  { id: "gov_pivot", domain: "Strategy", decision: "Trigger a strategic pivot", decisionMaker: "CEO", approvalRequired: "Board", escalationPath: "Emergency board session", timeToDecision: "1 week" },
  { id: "gov_competitive_response", domain: "Competitive", decision: "Launch competitive response (feature or messaging)", decisionMaker: "CPO", escalationPath: "Weekly standup → CEO if major", timeToDecision: "48 hours" },
  { id: "gov_headcount", domain: "Hiring", decision: "Approve new engineering hire", decisionMaker: "CTO", approvalRequired: "CEO (if outside phase plan)", escalationPath: "Monthly review", timeToDecision: "1 week" },
];

// =============================================================================
// COMPETITIVE WATCH
// =============================================================================

export const COMPETITIVE_WATCH: CompetitiveWatchItem[] = [
  { id: "cw_google_audio", competitor: "Google Arts & Culture", signal: "In-person audio tour feature launch", monitoringMethod: "App store monitoring + blog scraping + Google I/O announcements", frequency: "Weekly", owner: "Competitive intel", responsePlaybook: "Activate pivot_google_audio war room. 48-hour response plan." },
  { id: "cw_bloomberg_ai", competitor: "Bloomberg Connects", signal: "AI personalization or adaptive narration feature", monitoringMethod: "App store updates + Bloomberg Philanthropies press releases", frequency: "Weekly", owner: "Competitive intel", responsePlaybook: "Accelerate moat deepening. Publish quality comparison." },
  { id: "cw_acoustiguide_mobile", competitor: "Acoustiguide", signal: "Mobile-first product launch or partnership with app company", monitoringMethod: "Acoustiguide website + museum partner intel", frequency: "Biweekly", owner: "Head of Partnerships", responsePlaybook: "Target Acoustiguide's partner museums with migration offer." },
  { id: "cw_new_entrant", competitor: "Unknown", signal: "Well-funded new entrant (Series A+) in museum digital guide space", monitoringMethod: "Crunchbase alerts + museum conference exhibitors", frequency: "Monthly", owner: "Competitive intel", responsePlaybook: "Assess feature overlap, accelerate partnership signing velocity." },
  { id: "cw_museum_consortium", competitor: "AAM/ICOM", signal: "Museum consortium digital guide initiative", monitoringMethod: "AAM/ICOM conference proceedings + press releases", frequency: "Quarterly", owner: "Head of Partnerships", responsePlaybook: "Engage early as technology partner, not competitor." },
];

// =============================================================================
// ASSUMPTION TESTS
// =============================================================================

export const ASSUMPTION_TESTS: AssumptionTest[] = [
  { assumptionId: "a_quality_wins", testDescription: "Track free→paid conversion rate monthly. If quality drives conversions, rate should increase as quality improves.", dataSource: "Analytics platform", evaluationFrequency: "monthly", reviewer: "Growth Lead", metrics: ["free_to_paid_conversion", "factuality_score", "user_satisfaction"], escalationTrigger: "Conversion < 3% for 2 consecutive months" },
  { assumptionId: "a_cluster_effect", testDescription: "Compare organic app installs in cluster cities vs non-cluster cities.", dataSource: "Analytics platform + App store data", evaluationFrequency: "monthly", reviewer: "CPO", metrics: ["organic_installs_cluster_cities", "organic_installs_non_cluster", "install_ratio"], escalationTrigger: "Cluster-city install ratio < 1.3x for 3 months" },
  { assumptionId: "a_museum_budgets", testDescription: "Track partner close rate and average deal size.", dataSource: "CRM + partner pipeline", evaluationFrequency: "monthly", reviewer: "Head of Partnerships", metrics: ["qualified_lead_to_close_rate", "avg_contract_value", "budget_objection_rate"], escalationTrigger: "Close rate < 15% for 2 consecutive quarters" },
  { assumptionId: "a_ai_trust", testDescription: "Track pilot-to-contract conversion and curator approval rates.", dataSource: "Partner dashboard + CRM", evaluationFrequency: "monthly", reviewer: "Head of Partnerships", metrics: ["pilot_to_contract_conversion", "curator_approval_rate", "trust_nps"], escalationTrigger: "Pilot conversion < 50% at month 9" },
  { assumptionId: "a_personalization_value", testDescription: "Track D30 retention gap between personalized (3+ tours) and cold-start users.", dataSource: "Analytics platform", evaluationFrequency: "monthly", reviewer: "Head of AI", metrics: ["d30_personalized", "d30_cold_start", "retention_gap"], escalationTrigger: "Retention gap < 2pp for 3 months" },
  { assumptionId: "a_offline_critical", testDescription: "Track offline error reports and correlation with tour drops.", dataSource: "Error monitoring + analytics", evaluationFrequency: "monthly", reviewer: "Engineering Lead", metrics: ["offline_errors_per_week", "tour_drop_network_correlation", "museum_wifi_status"], escalationTrigger: "Offline errors < 5/week without our improvements (museums solved WiFi)" },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get a review meeting by ID */
export function getReviewMeeting(id: string): ReviewMeeting | undefined {
  return REVIEW_MEETINGS.find((r) => r.id === id);
}

/** Get all meetings for a given cadence */
export function getMeetingsByCadence(cadence: ReviewCadence): ReviewMeeting[] {
  return REVIEW_MEETINGS.filter((r) => r.cadence === cadence);
}

/** Get governance rule by domain */
export function getGovernanceByDomain(domain: string): GovernanceRule[] {
  return GOVERNANCE_RULES.filter((r) => r.domain.toLowerCase().includes(domain.toLowerCase()));
}

/** Get competitive watch items for a competitor */
export function getWatchItems(competitor: string): CompetitiveWatchItem[] {
  return COMPETITIVE_WATCH.filter((w) => w.competitor.toLowerCase().includes(competitor.toLowerCase()));
}

/** Get assumption test by assumption ID */
export function getAssumptionTest(assumptionId: string): AssumptionTest | undefined {
  return ASSUMPTION_TESTS.find((t) => t.assumptionId === assumptionId);
}

/** Calculate total meeting time per month (minutes) */
export function monthlyMeetingLoad(): number {
  let total = 0;
  for (const m of REVIEW_MEETINGS) {
    switch (m.cadence) {
      case "weekly": total += m.durationMinutes * 4; break;
      case "biweekly": total += m.durationMinutes * 2; break;
      case "monthly": total += m.durationMinutes; break;
      case "quarterly": total += m.durationMinutes / 3; break;
    }
  }
  return Math.round(total);
}

/** Get all required attendees across all meetings (for calendar planning) */
export function getRequiredAttendees(): string[] {
  const roles = new Set<string>();
  for (const m of REVIEW_MEETINGS) {
    for (const a of m.attendees) {
      if (a.required) roles.add(a.role);
    }
  }
  return [...roles].sort();
}
