/**
 * =============================================================================
 * MUSEUM ONBOARDING SLA — Phased onboarding with quality gates
 * =============================================================================
 *
 * Each museum partner goes through a structured onboarding with:
 *
 *   PHASES          Defined steps from contract signing to live launch.
 *   TIMELINES       Per-tier SLA targets (calendar days per phase).
 *   QUALITY GATES   Exit criteria that must pass before advancing.
 *   BREACH LOGIC    Auto-detect when a phase exceeds its SLA.
 *   ESCALATION      Owner + escalation path when SLAs are at risk.
 *
 * PHASES (applicable to Growth & Enterprise):
 *
 *   1. KICKOFF          Contract signed → kick-off call completed
 *   2. DATA_INGESTION   Museum provides floor plans, collection data, images
 *   3. CONTENT_BUILD    MuseStream builds curated tours + generates audio
 *   4. REVIEW           Museum reviews and approves content
 *   5. INTEGRATION      Technical integration (QR, ticketing, WiFi bundles)
 *   6. SOFT_LAUNCH      Internal testing with museum staff
 *   7. GO_LIVE          Public launch to visitors
 *   8. HYPERCARE        30-day post-launch support with daily check-ins
 *
 * EXPLORE tier uses a simplified self-serve flow (phases 1-3 auto, 7 auto).
 *
 * =============================================================================
 */

import type { PartnerTierId } from "./partnership-tiers";

// =============================================================================
// TYPES
// =============================================================================

export type OnboardingPhaseId =
  | "kickoff"
  | "data_ingestion"
  | "content_build"
  | "review"
  | "integration"
  | "soft_launch"
  | "go_live"
  | "hypercare";

export type OnboardingStatus =
  | "not_started"
  | "in_progress"
  | "blocked"
  | "completed"
  | "skipped";

export type SLAStatus = "on_track" | "at_risk" | "breached";

export interface OnboardingPhase {
  id: OnboardingPhaseId;
  name: string;
  description: string;
  /** Owner role responsible for this phase */
  owner: "museum" | "musestream" | "shared";
  /** SLA target in calendar days */
  slaDays: number;
  /** Quality gate exit criteria */
  qualityGates: QualityGate[];
  /** Dependencies — phases that must be completed first */
  dependsOn: OnboardingPhaseId[];
  /** Whether this phase applies to the given tier */
  applicableTiers: PartnerTierId[];
}

export interface QualityGate {
  id: string;
  description: string;
  /** Automated check (if available) or manual sign-off */
  checkType: "automated" | "manual";
  /** Whether this gate is required to pass (vs. advisory) */
  required: boolean;
}

/** A museum's live onboarding state */
export interface OnboardingState {
  museumId: string;
  partnerId: string;
  tierId: PartnerTierId;
  /** Per-phase status */
  phases: PhaseState[];
  /** Overall onboarding status */
  overallStatus: "active" | "completed" | "stalled" | "abandoned";
  /** When onboarding started */
  startedAt: Date;
  /** When onboarding completed (null if in-progress) */
  completedAt: Date | null;
  /** Assigned CSM (for Growth/Enterprise) */
  assignedCSM: string | null;
  /** Total elapsed days */
  elapsedDays: number;
  /** SLA summary */
  slaStatus: SLAStatus;
}

export interface PhaseState {
  phaseId: OnboardingPhaseId;
  status: OnboardingStatus;
  startedAt: Date | null;
  completedAt: Date | null;
  /** Days elapsed in this phase */
  elapsedDays: number;
  /** SLA target for this phase (from tier config) */
  slaDays: number;
  /** Whether SLA is breached */
  slaStatus: SLAStatus;
  /** Quality gate results */
  gateResults: Array<{ gateId: string; passed: boolean; checkedAt: Date | null }>;
  /** Blocker description (if status is "blocked") */
  blockerNote: string | null;
}

/** Escalation when SLA is at risk or breached */
export interface SLAEscalation {
  museumId: string;
  phaseId: OnboardingPhaseId;
  severity: "at_risk" | "breached";
  elapsedDays: number;
  slaDays: number;
  overdueDays: number;
  message: string;
  escalateTo: string;
}

// =============================================================================
// PHASE DEFINITIONS
// =============================================================================

export const ONBOARDING_PHASES: OnboardingPhase[] = [
  {
    id: "kickoff",
    name: "Kickoff",
    description: "Contract signed, kick-off call completed, stakeholders identified",
    owner: "shared",
    slaDays: 3,
    qualityGates: [
      { id: "KO-01", description: "Contract fully executed", checkType: "manual", required: true },
      { id: "KO-02", description: "Kick-off call completed with key stakeholders", checkType: "manual", required: true },
      { id: "KO-03", description: "Museum primary contact identified in CRM", checkType: "automated", required: true },
      { id: "KO-04", description: "Onboarding timeline agreed in writing", checkType: "manual", required: true },
    ],
    dependsOn: [],
    applicableTiers: ["growth", "enterprise"],
  },
  {
    id: "data_ingestion",
    name: "Data Ingestion",
    description: "Museum provides floor plans, collection data, high-res images, and gallery layout",
    owner: "museum",
    slaDays: 14,
    qualityGates: [
      { id: "DI-01", description: "Floor plan SVGs or CAD files received", checkType: "manual", required: true },
      { id: "DI-02", description: "Collection catalog (≥80% of exhibit items) ingested", checkType: "automated", required: true },
      { id: "DI-03", description: "High-resolution images for ≥10 hero artworks", checkType: "automated", required: true },
      { id: "DI-04", description: "Gallery adjacency map validated", checkType: "automated", required: true },
      { id: "DI-05", description: "Walking directions source material provided", checkType: "manual", required: false },
    ],
    dependsOn: ["kickoff"],
    applicableTiers: ["growth", "enterprise"],
  },
  {
    id: "content_build",
    name: "Content Build",
    description: "MuseStream generates curated tours, narration scripts, and audio",
    owner: "musestream",
    slaDays: 14,
    qualityGates: [
      { id: "CB-01", description: "≥3 curated tour themes created", checkType: "automated", required: true },
      { id: "CB-02", description: "All tours pass factuality eval (≥75 score)", checkType: "automated", required: true },
      { id: "CB-03", description: "All tours pass narrative eval (≥70 score)", checkType: "automated", required: true },
      { id: "CB-04", description: "All tours pass accessibility eval (≥80 score)", checkType: "automated", required: true },
      { id: "CB-05", description: "Audio generated for all stops (TTS quality gate passes)", checkType: "automated", required: true },
      { id: "CB-06", description: "Wayfinding eval passes (≥70 score)", checkType: "automated", required: true },
    ],
    dependsOn: ["data_ingestion"],
    applicableTiers: ["explore", "growth", "enterprise"],
  },
  {
    id: "review",
    name: "Museum Review",
    description: "Museum staff reviews tours for accuracy, tone, and brand alignment",
    owner: "museum",
    slaDays: 10,
    qualityGates: [
      { id: "RV-01", description: "Museum approves ≥1 tour for launch", checkType: "manual", required: true },
      { id: "RV-02", description: "Factual corrections incorporated (if any)", checkType: "manual", required: true },
      { id: "RV-03", description: "Brand voice alignment confirmed", checkType: "manual", required: false },
    ],
    dependsOn: ["content_build"],
    applicableTiers: ["growth", "enterprise"],
  },
  {
    id: "integration",
    name: "Technical Integration",
    description: "QR codes placed, ticketing connected, WiFi bundles configured",
    owner: "shared",
    slaDays: 7,
    qualityGates: [
      { id: "IN-01", description: "QR codes generated and placement plan approved", checkType: "automated", required: true },
      { id: "IN-02", description: "Custom domain configured (if applicable)", checkType: "automated", required: false },
      { id: "IN-03", description: "Ticketing/POS integration tested (if applicable)", checkType: "automated", required: false },
      { id: "IN-04", description: "Offline bundles deployed to museum WiFi (if applicable)", checkType: "automated", required: false },
    ],
    dependsOn: ["review"],
    applicableTiers: ["growth", "enterprise"],
  },
  {
    id: "soft_launch",
    name: "Soft Launch",
    description: "Internal testing with museum staff and select visitors",
    owner: "shared",
    slaDays: 7,
    qualityGates: [
      { id: "SL-01", description: "≥5 staff members completed a full tour", checkType: "automated", required: true },
      { id: "SL-02", description: "Staff NPS ≥ 40", checkType: "automated", required: true },
      { id: "SL-03", description: "No critical bugs reported", checkType: "manual", required: true },
      { id: "SL-04", description: "Audio plays correctly in museum environment (echo, noise)", checkType: "manual", required: true },
    ],
    dependsOn: ["integration"],
    applicableTiers: ["growth", "enterprise"],
  },
  {
    id: "go_live",
    name: "Go Live",
    description: "Public launch — visitors can access tours",
    owner: "musestream",
    slaDays: 1,
    qualityGates: [
      { id: "GL-01", description: "Launch announcement sent to museum", checkType: "manual", required: true },
      { id: "GL-02", description: "QR signage deployed in galleries", checkType: "manual", required: true },
      { id: "GL-03", description: "Analytics pipeline verified (events flowing)", checkType: "automated", required: true },
    ],
    dependsOn: ["soft_launch"],
    applicableTiers: ["explore", "growth", "enterprise"],
  },
  {
    id: "hypercare",
    name: "Hypercare",
    description: "30-day post-launch intensive support with daily monitoring",
    owner: "musestream",
    slaDays: 30,
    qualityGates: [
      { id: "HC-01", description: "Day-7 visitor engagement report delivered", checkType: "automated", required: true },
      { id: "HC-02", description: "Day-14 content optimization pass completed", checkType: "manual", required: true },
      { id: "HC-03", description: "Day-30 success metrics QBR scheduled", checkType: "manual", required: true },
      { id: "HC-04", description: "Visitor NPS ≥ 30 during hypercare period", checkType: "automated", required: true },
    ],
    dependsOn: ["go_live"],
    applicableTiers: ["growth", "enterprise"],
  },
];

// =============================================================================
// SLA TIMELINES PER TIER
// =============================================================================

/** Total SLA target (days) from contract to go-live, per tier */
export const SLA_TARGETS: Record<PartnerTierId, {
  totalDays: number;
  perPhase: Partial<Record<OnboardingPhaseId, number>>;
}> = {
  explore: {
    totalDays: 21, // 3 weeks self-serve
    perPhase: {
      content_build: 14,
      go_live: 7,
    },
  },
  growth: {
    totalDays: 56, // 8 weeks
    perPhase: {
      kickoff: 3,
      data_ingestion: 14,
      content_build: 14,
      review: 10,
      integration: 7,
      soft_launch: 7,
      go_live: 1,
    },
  },
  enterprise: {
    totalDays: 84, // 12 weeks
    perPhase: {
      kickoff: 5,
      data_ingestion: 21,
      content_build: 21,
      review: 14,
      integration: 14,
      soft_launch: 7,
      go_live: 2,
    },
  },
};

// =============================================================================
// SLA ENGINE
// =============================================================================

/** Get the SLA target for a specific phase and tier */
export function getPhaseSLA(tierId: PartnerTierId, phaseId: OnboardingPhaseId): number {
  return SLA_TARGETS[tierId].perPhase[phaseId] ??
    ONBOARDING_PHASES.find((p) => p.id === phaseId)?.slaDays ?? 7;
}

/** Get phases applicable to a tier */
export function getTierPhases(tierId: PartnerTierId): OnboardingPhase[] {
  return ONBOARDING_PHASES.filter((p) => p.applicableTiers.includes(tierId));
}

/** Compute SLA status for a single phase */
export function computePhaseSLAStatus(elapsedDays: number, slaDays: number): SLAStatus {
  if (elapsedDays > slaDays) return "breached";
  if (elapsedDays > slaDays * 0.8) return "at_risk";
  return "on_track";
}

/** Compute overall SLA status across all phases */
export function computeOverallSLAStatus(phases: PhaseState[]): SLAStatus {
  if (phases.some((p) => p.slaStatus === "breached")) return "breached";
  if (phases.some((p) => p.slaStatus === "at_risk")) return "at_risk";
  return "on_track";
}

/** Check if all quality gates for a phase have passed */
export function areGatesPassed(phaseState: PhaseState): boolean {
  const phaseDef = ONBOARDING_PHASES.find((p) => p.id === phaseState.phaseId);
  if (!phaseDef) return false;

  const requiredGates = phaseDef.qualityGates.filter((g) => g.required);
  return requiredGates.every((gate) => {
    const result = phaseState.gateResults.find((r) => r.gateId === gate.id);
    return result?.passed === true;
  });
}

/** Generate escalation alerts for at-risk or breached phases */
export function generateEscalations(state: OnboardingState): SLAEscalation[] {
  const escalations: SLAEscalation[] = [];

  for (const phase of state.phases) {
    if (phase.status !== "in_progress" && phase.status !== "blocked") continue;
    if (phase.slaStatus === "on_track") continue;

    const overdueDays = Math.max(0, phase.elapsedDays - phase.slaDays);

    escalations.push({
      museumId: state.museumId,
      phaseId: phase.phaseId,
      severity: phase.slaStatus as "at_risk" | "breached",
      elapsedDays: phase.elapsedDays,
      slaDays: phase.slaDays,
      overdueDays,
      message: phase.slaStatus === "breached"
        ? `Phase "${phase.phaseId}" is ${overdueDays} day(s) overdue for museum ${state.museumId}`
        : `Phase "${phase.phaseId}" is at risk (${phase.elapsedDays}/${phase.slaDays} days) for museum ${state.museumId}`,
      escalateTo: phase.slaStatus === "breached"
        ? "vp_partnerships"
        : state.assignedCSM ?? "partnerships_team",
    });
  }

  return escalations;
}

/** Initialize onboarding state for a new museum partner */
export function initOnboardingState(
  museumId: string,
  partnerId: string,
  tierId: PartnerTierId,
  csm?: string,
): OnboardingState {
  const phases = getTierPhases(tierId);

  return {
    museumId,
    partnerId,
    tierId,
    phases: phases.map((phase) => ({
      phaseId: phase.id,
      status: "not_started",
      startedAt: null,
      completedAt: null,
      elapsedDays: 0,
      slaDays: getPhaseSLA(tierId, phase.id),
      slaStatus: "on_track",
      gateResults: phase.qualityGates.map((g) => ({
        gateId: g.id,
        passed: false,
        checkedAt: null,
      })),
      blockerNote: null,
    })),
    overallStatus: "active",
    startedAt: new Date(),
    completedAt: null,
    assignedCSM: csm ?? null,
    elapsedDays: 0,
    slaStatus: "on_track",
  };
}
