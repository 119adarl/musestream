/**
 * =============================================================================
 * PARTNER LIFECYCLE — State machine from lead → expansion
 * =============================================================================
 *
 * Pipeline stages:
 *
 *   LEAD          Museum expresses interest (inbound / outbound)
 *   QUALIFIED     Discovery call completed, fit confirmed
 *   PILOT         Free trial (Explore tier) running with ≤3 tours
 *   NEGOTIATION   Pilot successful, contract terms being negotiated
 *   ONBOARDING    Contract signed, onboarding in progress
 *   ACTIVE        Live with visitors, fully operational
 *   EXPANSION     Adding tours, upgrading tier, or multi-venue
 *   CHURNED       Contract ended or not renewed
 *
 * Each stage has:
 *   - Entry criteria (what must be true to enter)
 *   - Exit criteria (what must be true to advance)
 *   - Automation triggers (things that happen automatically)
 *   - Owner (who drives this stage)
 *   - SLA (max days in this stage)
 *
 * =============================================================================
 */

import type { PartnerTierId } from "../gtm/partnership-tiers";

// =============================================================================
// TYPES
// =============================================================================

export type LifecycleStage =
  | "lead"
  | "qualified"
  | "pilot"
  | "negotiation"
  | "onboarding"
  | "active"
  | "expansion"
  | "churned";

export type TransitionTrigger =
  | "manual"
  | "automated"
  | "time_based"
  | "metric_based"
  | "approval";

export interface StageDefinition {
  stage: LifecycleStage;
  name: string;
  description: string;
  owner: "partnerships" | "csm" | "museum" | "ops" | "engineering";
  maxDaysInStage: number | null;
  entryCriteria: string[];
  exitCriteria: string[];
  automationTriggers: AutomationTrigger[];
  nextStages: LifecycleStage[];
  kpis: string[];
}

export interface AutomationTrigger {
  name: string;
  condition: string;
  action: string;
  type: TransitionTrigger;
}

export interface PartnerRecord {
  id: string;
  museumId: string;
  museumName: string;
  currentStage: LifecycleStage;
  tier: PartnerTierId;
  stageHistory: StageTransition[];
  contacts: PartnerContact[];
  dealValue: DealValue;
  healthScore: number;
  nextAction: string;
  nextActionDueDate: string;
  assignedCSM: string | null;
  assignedAE: string | null;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, string>;
}

export interface StageTransition {
  from: LifecycleStage;
  to: LifecycleStage;
  trigger: TransitionTrigger;
  triggeredBy: string;
  reason: string;
  timestamp: string;
  metadata?: Record<string, string>;
}

export interface PartnerContact {
  name: string;
  email: string;
  role: "decision_maker" | "champion" | "technical" | "operations" | "curator";
  primary: boolean;
}

export interface DealValue {
  estimatedARR: number;
  tier: PartnerTierId;
  setupFee: number;
  monthlyFee: number;
  revenueSharePct: number;
  contractMonths: number;
}

// =============================================================================
// STAGE DEFINITIONS
// =============================================================================

export const LIFECYCLE_STAGES: StageDefinition[] = [
  {
    stage: "lead",
    name: "Lead",
    description: "Museum has expressed interest or been identified as a prospect",
    owner: "partnerships",
    maxDaysInStage: 30,
    entryCriteria: [
      "Museum contact information captured",
      "Museum type and size identified",
    ],
    exitCriteria: [
      "Discovery call completed",
      "Decision maker identified",
      "Fit score ≥ 60/100",
    ],
    automationTriggers: [
      { name: "Auto-assign AE", condition: "Lead created", action: "Assign account executive based on region", type: "automated" },
      { name: "Welcome sequence", condition: "Lead created", action: "Send 3-email welcome sequence with case studies", type: "automated" },
      { name: "Stale lead alert", condition: "No activity for 14 days", action: "Alert AE and suggest re-engagement", type: "time_based" },
    ],
    nextStages: ["qualified", "churned"],
    kpis: ["Lead response time (< 4h)", "Discovery call rate (> 40%)"],
  },

  {
    stage: "qualified",
    name: "Qualified",
    description: "Discovery completed, museum is a good fit, demo scheduled or completed",
    owner: "partnerships",
    maxDaysInStage: 21,
    entryCriteria: [
      "Discovery call completed",
      "Museum confirms interest in pilot",
      "Decision maker engaged",
    ],
    exitCriteria: [
      "Pilot terms agreed (duration, success criteria)",
      "Museum provides basic collection data",
      "Pilot kick-off date set",
    ],
    automationTriggers: [
      { name: "Create pilot workspace", condition: "Qualified stage entered", action: "Provision Explore tier tenant in staging", type: "automated" },
      { name: "Send pilot proposal", condition: "Demo completed", action: "Auto-generate pilot proposal with ROI projections", type: "automated" },
    ],
    nextStages: ["pilot", "churned"],
    kpis: ["Qualified-to-pilot rate (> 60%)", "Time to pilot start (< 14 days)"],
  },

  {
    stage: "pilot",
    name: "Pilot",
    description: "Museum running free Explore tier trial with ≤3 tours",
    owner: "csm",
    maxDaysInStage: 60,
    entryCriteria: [
      "Explore tier tenant provisioned",
      "At least 1 tour generated",
      "Museum staff have access",
    ],
    exitCriteria: [
      "Minimum 100 tour starts during pilot",
      "NPS ≥ 40 from pilot visitors",
      "Museum champion confirms value",
      "Expansion discussion initiated",
    ],
    automationTriggers: [
      { name: "Weekly pilot report", condition: "Every Monday", action: "Send automated pilot performance email to museum", type: "time_based" },
      { name: "Pilot success alert", condition: "100 tour starts AND NPS ≥ 40", action: "Alert CSM: pilot success criteria met, schedule expansion call", type: "metric_based" },
      { name: "Pilot at risk", condition: "Day 30 and < 25 tour starts", action: "Alert CSM: pilot engagement low, schedule check-in", type: "metric_based" },
      { name: "Pilot expiry warning", condition: "Day 50 of 60", action: "Send 'pilot ending soon' email with conversion offer", type: "time_based" },
    ],
    nextStages: ["negotiation", "churned"],
    kpis: ["Pilot-to-paid conversion (> 40%)", "Avg pilot tour starts (> 200)", "Pilot NPS (> 50)"],
  },

  {
    stage: "negotiation",
    name: "Negotiation",
    description: "Pilot successful, negotiating Growth or Enterprise contract",
    owner: "partnerships",
    maxDaysInStage: 30,
    entryCriteria: [
      "Pilot success criteria met",
      "Budget holder engaged",
      "Tier and pricing proposal sent",
    ],
    exitCriteria: [
      "Contract signed",
      "Payment method configured",
      "Kick-off date scheduled",
    ],
    automationTriggers: [
      { name: "Generate contract", condition: "Terms agreed", action: "Auto-generate contract from template with agreed terms", type: "automated" },
      { name: "Negotiation stale", condition: "No activity for 10 days", action: "Alert AE: follow up on contract status", type: "time_based" },
    ],
    nextStages: ["onboarding", "churned"],
    kpis: ["Close rate (> 50%)", "Avg deal cycle (< 25 days)", "Avg contract value"],
  },

  {
    stage: "onboarding",
    name: "Onboarding",
    description: "Contract signed, museum being onboarded per SLA-driven playbook",
    owner: "csm",
    maxDaysInStage: 56,
    entryCriteria: [
      "Contract signed",
      "Tenant upgraded to Growth/Enterprise",
      "Kick-off call completed",
    ],
    exitCriteria: [
      "All onboarding phases completed",
      "Tours live and accessible to visitors",
      "Museum staff trained on admin dashboard",
      "Go-live announcement published",
    ],
    automationTriggers: [
      { name: "Provision production tenant", condition: "Contract signed", action: "Upgrade tenant tier, enable features, create admin accounts", type: "automated" },
      { name: "Onboarding SLA tracker", condition: "Daily", action: "Check onboarding phase SLAs, alert on breach risk", type: "time_based" },
      { name: "Content quality gate", condition: "Content build complete", action: "Run automated quality eval on all generated tours", type: "automated" },
    ],
    nextStages: ["active"],
    kpis: ["Time-to-live (Growth < 6 weeks, Enterprise < 10 weeks)", "Onboarding NPS (> 70)"],
  },

  {
    stage: "active",
    name: "Active",
    description: "Museum live with visitors, regular engagement and support",
    owner: "csm",
    maxDaysInStage: null,
    entryCriteria: [
      "Tours live and receiving visitor traffic",
      "Hypercare period completed",
      "Regular reporting cadence established",
    ],
    exitCriteria: [
      "Expansion criteria met (usage > 80% of tier limit)",
      "OR contract renewal discussion due (90 days before expiry)",
      "OR churn signals detected",
    ],
    automationTriggers: [
      { name: "Monthly success report", condition: "1st of each month", action: "Generate and send monthly success metrics to museum", type: "time_based" },
      { name: "QBR preparation", condition: "15 days before quarter end", action: "Auto-generate QBR deck with metrics and recommendations", type: "time_based" },
      { name: "Expansion signal", condition: "Usage > 80% of tier limit for 2 consecutive weeks", action: "Alert CSM: expansion opportunity detected", type: "metric_based" },
      { name: "Churn risk alert", condition: "Health score drops below 50", action: "Alert CSM + VP: churn risk detected, schedule save call", type: "metric_based" },
      { name: "Renewal reminder", condition: "90 days before contract expiry", action: "Create renewal task for AE + CSM", type: "time_based" },
    ],
    nextStages: ["expansion", "churned"],
    kpis: ["Net revenue retention (> 110%)", "Gross churn (< 10% annual)", "Health score (avg > 75)"],
  },

  {
    stage: "expansion",
    name: "Expansion",
    description: "Museum adding tours, upgrading tier, or expanding to multiple venues",
    owner: "csm",
    maxDaysInStage: 45,
    entryCriteria: [
      "Expansion opportunity identified",
      "Museum confirms expansion intent",
    ],
    exitCriteria: [
      "New contract/amendment signed",
      "Expanded features provisioned",
      "New tours or venues live",
    ],
    automationTriggers: [
      { name: "Expansion proposal", condition: "Expansion entered", action: "Auto-generate upgrade proposal with usage data and ROI projection", type: "automated" },
      { name: "Multi-venue setup", condition: "New venue added", action: "Provision new museum under same tenant with inherited branding", type: "automated" },
    ],
    nextStages: ["active", "churned"],
    kpis: ["Expansion close rate (> 70%)", "Avg expansion value", "Time to expansion close (< 30 days)"],
  },

  {
    stage: "churned",
    name: "Churned",
    description: "Museum contract ended, not renewed, or pilot abandoned",
    owner: "partnerships",
    maxDaysInStage: null,
    entryCriteria: [
      "Contract expired and not renewed",
      "OR museum requested cancellation",
      "OR pilot abandoned without conversion",
    ],
    exitCriteria: [
      "Win-back campaign triggered after 90 days",
    ],
    automationTriggers: [
      { name: "Offboard tenant", condition: "Churned entered", action: "Suspend tenant, export data per contract, archive content", type: "automated" },
      { name: "Exit survey", condition: "Churned entered", action: "Send exit survey to museum contacts", type: "automated" },
      { name: "Win-back campaign", condition: "90 days after churn", action: "Send win-back email with product updates and special offer", type: "time_based" },
    ],
    nextStages: ["lead"],
    kpis: ["Churn reasons analysis", "Win-back rate (> 10%)", "Data export compliance (100%)"],
  },
];

// =============================================================================
// STATE MACHINE
// =============================================================================

/** Valid transitions between stages */
export const VALID_TRANSITIONS: Record<LifecycleStage, LifecycleStage[]> = {
  lead: ["qualified", "churned"],
  qualified: ["pilot", "churned"],
  pilot: ["negotiation", "churned"],
  negotiation: ["onboarding", "churned"],
  onboarding: ["active"],
  active: ["expansion", "churned"],
  expansion: ["active", "churned"],
  churned: ["lead"],
};

/** Check if a transition is valid */
export function isValidTransition(from: LifecycleStage, to: LifecycleStage): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Transition a partner to a new stage */
export function transitionPartner(
  partner: PartnerRecord,
  to: LifecycleStage,
  trigger: TransitionTrigger,
  triggeredBy: string,
  reason: string,
): PartnerRecord {
  if (!isValidTransition(partner.currentStage, to)) {
    throw new Error(`Invalid transition: ${partner.currentStage} → ${to}`);
  }

  const transition: StageTransition = {
    from: partner.currentStage,
    to,
    trigger,
    triggeredBy,
    reason,
    timestamp: new Date().toISOString(),
  };

  return {
    ...partner,
    currentStage: to,
    stageHistory: [...partner.stageHistory, transition],
    updatedAt: new Date().toISOString(),
  };
}

/** Get stage definition */
export function getStage(stage: LifecycleStage): StageDefinition {
  return LIFECYCLE_STAGES.find((s) => s.stage === stage)!;
}

/** Compute days in current stage */
export function daysInCurrentStage(partner: PartnerRecord): number {
  const lastTransition = partner.stageHistory[partner.stageHistory.length - 1];
  const since = lastTransition ? new Date(lastTransition.timestamp) : new Date(partner.createdAt);
  return Math.floor((Date.now() - since.getTime()) / 86_400_000);
}

/** Check if current stage SLA is breached */
export function isSLABreached(partner: PartnerRecord): boolean {
  const stage = getStage(partner.currentStage);
  if (!stage.maxDaysInStage) return false;
  return daysInCurrentStage(partner) > stage.maxDaysInStage;
}

/** Get pipeline summary across all partners */
export function getPipelineSummary(partners: PartnerRecord[]): Record<LifecycleStage, { count: number; totalARR: number }> {
  const summary: Record<LifecycleStage, { count: number; totalARR: number }> = {
    lead: { count: 0, totalARR: 0 },
    qualified: { count: 0, totalARR: 0 },
    pilot: { count: 0, totalARR: 0 },
    negotiation: { count: 0, totalARR: 0 },
    onboarding: { count: 0, totalARR: 0 },
    active: { count: 0, totalARR: 0 },
    expansion: { count: 0, totalARR: 0 },
    churned: { count: 0, totalARR: 0 },
  };

  for (const p of partners) {
    summary[p.currentStage].count++;
    summary[p.currentStage].totalARR += p.dealValue.estimatedARR;
  }

  return summary;
}

/** Create a new partner record */
export function createPartnerRecord(
  museumId: string,
  museumName: string,
  contacts: PartnerContact[],
  tier: PartnerTierId = "explore",
): PartnerRecord {
  return {
    id: `partner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    museumId,
    museumName,
    currentStage: "lead",
    tier,
    stageHistory: [],
    contacts,
    dealValue: {
      estimatedARR: 0,
      tier,
      setupFee: 0,
      monthlyFee: 0,
      revenueSharePct: 0,
      contractMonths: 0,
    },
    healthScore: 50,
    nextAction: "Schedule discovery call",
    nextActionDueDate: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    assignedCSM: null,
    assignedAE: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    metadata: {},
  };
}
