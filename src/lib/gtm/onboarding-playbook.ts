/**
 * =============================================================================
 * ONBOARDING PLAYBOOKS — Tier-specific checklists and milestones
 * =============================================================================
 *
 * Each partnership tier has a structured playbook:
 *
 *   EXPLORE     Self-serve: museum signs up, uploads basics, we auto-generate
 *               tours, they review, go live. Minimal human touch.
 *
 *   GROWTH      Guided: dedicated onboarding specialist runs kick-off call,
 *               manages data ingestion, curates tours, coordinates review,
 *               handles integrations, runs soft launch. ~8 weeks.
 *
 *   ENTERPRISE  White-glove: VP-level engagement, custom scoping, dedicated
 *               CSM, multi-stakeholder reviews, deep integrations, co-branded
 *               launch event. ~12 weeks.
 *
 * Each playbook step maps to an onboarding phase and includes:
 *   - Checklist items (what must be done)
 *   - Owner (who does it)
 *   - Milestone definition (how we know it's done)
 *   - Automated checks (what we can verify in code)
 *
 * =============================================================================
 */

import type { PartnerTierId } from "./partnership-tiers";
import type { OnboardingPhaseId } from "./onboarding-sla";

// =============================================================================
// TYPES
// =============================================================================

export interface PlaybookStep {
  /** Step ID (unique within playbook) */
  id: string;
  /** Which onboarding phase this belongs to */
  phaseId: OnboardingPhaseId;
  /** Human-readable title */
  title: string;
  /** Detailed description / instructions */
  description: string;
  /** Who is responsible */
  owner: "museum" | "musestream" | "shared";
  /** Specific role (for musestream side) */
  role?: "csm" | "content_lead" | "engineering" | "partnerships" | "ops";
  /** Whether this step can be automated */
  automatable: boolean;
  /** Estimated effort in hours */
  effortHours: number;
  /** Milestone — how we know this step is done */
  milestone: string;
  /** Blocking — must complete before next phase */
  blocking: boolean;
}

export interface Playbook {
  tierId: PartnerTierId;
  name: string;
  description: string;
  /** Total estimated effort (hours) across all steps */
  totalEffortHours: number;
  /** Steps in execution order */
  steps: PlaybookStep[];
}

// =============================================================================
// EXPLORE PLAYBOOK (Self-Serve)
// =============================================================================

const EXPLORE_STEPS: PlaybookStep[] = [
  {
    id: "EX-01",
    phaseId: "content_build",
    title: "Museum creates account",
    description: "Museum partner signs up via the partner portal and selects Explore tier.",
    owner: "museum",
    automatable: true,
    effortHours: 0.25,
    milestone: "Account created with museum profile populated",
    blocking: true,
  },
  {
    id: "EX-02",
    phaseId: "content_build",
    title: "Upload collection data",
    description: "Museum uploads a CSV or connects their collection API. We ingest exhibit names, artists, dates, gallery locations, and descriptions.",
    owner: "museum",
    automatable: true,
    effortHours: 2,
    milestone: "≥20 exhibit items ingested with gallery locations",
    blocking: true,
  },
  {
    id: "EX-03",
    phaseId: "content_build",
    title: "Upload floor plan",
    description: "Museum uploads floor plan images or SVGs. We auto-extract gallery layout and walking paths.",
    owner: "museum",
    automatable: true,
    effortHours: 1,
    milestone: "Floor plan processed with ≥3 identified galleries",
    blocking: false,
  },
  {
    id: "EX-04",
    phaseId: "content_build",
    title: "Auto-generate tours",
    description: "System generates 3 curated tours based on the collection. Tours run through eval harness (factuality, narrative, accessibility, wayfinding).",
    owner: "musestream",
    role: "content_lead",
    automatable: true,
    effortHours: 0,
    milestone: "3 tours pass all quality evals",
    blocking: true,
  },
  {
    id: "EX-05",
    phaseId: "content_build",
    title: "Generate audio narration",
    description: "TTS pipeline generates audio for all tour stops. Quality gate runs automatically.",
    owner: "musestream",
    automatable: true,
    effortHours: 0,
    milestone: "Audio generated for 100% of stops, TTS quality gate passes",
    blocking: true,
  },
  {
    id: "EX-06",
    phaseId: "go_live",
    title: "Museum reviews preview",
    description: "Museum receives preview links and reviews tours for accuracy. Self-serve feedback form.",
    owner: "museum",
    automatable: false,
    effortHours: 2,
    milestone: "Museum approves ≥1 tour (or submits corrections)",
    blocking: true,
  },
  {
    id: "EX-07",
    phaseId: "go_live",
    title: "Generate QR codes",
    description: "System generates printable QR codes linking to each tour. Museum prints and places them.",
    owner: "shared",
    automatable: true,
    effortHours: 0.5,
    milestone: "QR sheet downloaded by museum",
    blocking: false,
  },
  {
    id: "EX-08",
    phaseId: "go_live",
    title: "Go live",
    description: "Tours are published and accessible to visitors via QR scan or direct link.",
    owner: "musestream",
    automatable: true,
    effortHours: 0,
    milestone: "Tours live, analytics events flowing",
    blocking: true,
  },
];

// =============================================================================
// GROWTH PLAYBOOK (Guided)
// =============================================================================

const GROWTH_STEPS: PlaybookStep[] = [
  // Kickoff
  {
    id: "GR-01",
    phaseId: "kickoff",
    title: "Execute partnership agreement",
    description: "Legal reviews and signs Growth partnership agreement. Includes data processing addendum (GDPR).",
    owner: "shared",
    role: "partnerships",
    automatable: false,
    effortHours: 4,
    milestone: "Signed agreement in CRM",
    blocking: true,
  },
  {
    id: "GR-02",
    phaseId: "kickoff",
    title: "Kick-off call",
    description: "1-hour call with museum director, curator lead, and IT contact. Introduce MuseStream team, walk through timeline, assign stakeholders.",
    owner: "musestream",
    role: "csm",
    automatable: false,
    effortHours: 2,
    milestone: "Meeting notes + action items distributed",
    blocking: true,
  },
  {
    id: "GR-03",
    phaseId: "kickoff",
    title: "Set up museum in partner portal",
    description: "Create museum account, configure tier, assign CSM, set up Slack channel.",
    owner: "musestream",
    role: "ops",
    automatable: true,
    effortHours: 1,
    milestone: "Partner portal access granted to museum",
    blocking: true,
  },
  // Data ingestion
  {
    id: "GR-04",
    phaseId: "data_ingestion",
    title: "Collect floor plans",
    description: "Obtain floor plan SVGs, CAD files, or high-res photos. Convert to walkable gallery graph.",
    owner: "museum",
    automatable: false,
    effortHours: 4,
    milestone: "Floor plan SVGs ingested with gallery adjacency validated",
    blocking: true,
  },
  {
    id: "GR-05",
    phaseId: "data_ingestion",
    title: "Ingest collection catalog",
    description: "Import museum collection via CSV, API, or manual entry. Map to our exhibit schema.",
    owner: "shared",
    role: "content_lead",
    automatable: true,
    effortHours: 8,
    milestone: "≥80% of featured exhibits ingested",
    blocking: true,
  },
  {
    id: "GR-06",
    phaseId: "data_ingestion",
    title: "Collect high-res images",
    description: "Museum provides hero images for top artworks. We optimize for mobile display.",
    owner: "museum",
    automatable: false,
    effortHours: 3,
    milestone: "≥10 hero images at ≥1200px width",
    blocking: false,
  },
  {
    id: "GR-07",
    phaseId: "data_ingestion",
    title: "Walking directions source",
    description: "Museum provides or co-creates walking directions between galleries. Staff walkthrough recorded.",
    owner: "shared",
    role: "content_lead",
    automatable: false,
    effortHours: 4,
    milestone: "Walking directions for all gallery transitions",
    blocking: false,
  },
  // Content build
  {
    id: "GR-08",
    phaseId: "content_build",
    title: "Generate curated tours",
    description: "Content lead + AI pipeline generate 5+ thematic tours. Each tour reviewed against eval harness.",
    owner: "musestream",
    role: "content_lead",
    automatable: true,
    effortHours: 8,
    milestone: "5 tours pass all quality evals (factuality ≥75, narrative ≥70, accessibility ≥80, wayfinding ≥70)",
    blocking: true,
  },
  {
    id: "GR-09",
    phaseId: "content_build",
    title: "Configure custom voice",
    description: "Select and configure a branded voice persona (e.g., warm scholarly, energetic explorer).",
    owner: "shared",
    role: "content_lead",
    automatable: false,
    effortHours: 4,
    milestone: "Voice persona approved by museum, TTS configured",
    blocking: false,
  },
  {
    id: "GR-10",
    phaseId: "content_build",
    title: "Generate all audio",
    description: "TTS pipeline generates audio for all tour stops, opening/closing narrations, and walking commentary.",
    owner: "musestream",
    automatable: true,
    effortHours: 0,
    milestone: "100% audio generated, TTS quality gate passes",
    blocking: true,
  },
  // Review
  {
    id: "GR-11",
    phaseId: "review",
    title: "Museum content review",
    description: "Museum curator reviews tour scripts for factual accuracy, tone, and brand alignment. Feedback via portal.",
    owner: "museum",
    automatable: false,
    effortHours: 8,
    milestone: "Museum signs off on ≥3 tours",
    blocking: true,
  },
  {
    id: "GR-12",
    phaseId: "review",
    title: "Incorporate feedback",
    description: "Content lead addresses museum feedback, regenerates affected scripts and audio.",
    owner: "musestream",
    role: "content_lead",
    automatable: true,
    effortHours: 4,
    milestone: "All feedback items resolved, tours re-pass evals",
    blocking: true,
  },
  // Integration
  {
    id: "GR-13",
    phaseId: "integration",
    title: "Configure co-branded experience",
    description: "Set up museum logo, color theme, custom domain, and co-branded landing page.",
    owner: "musestream",
    role: "engineering",
    automatable: true,
    effortHours: 4,
    milestone: "Co-branded page live at museum.musestream.app",
    blocking: true,
  },
  {
    id: "GR-14",
    phaseId: "integration",
    title: "Deploy QR signage",
    description: "Generate QR codes for each gallery. Museum prints and installs signage.",
    owner: "shared",
    automatable: true,
    effortHours: 2,
    milestone: "QR codes placed in ≥80% of galleries",
    blocking: true,
  },
  {
    id: "GR-15",
    phaseId: "integration",
    title: "Deploy offline bundles",
    description: "Pre-build offline bundles and deploy to museum WiFi captive portal.",
    owner: "musestream",
    role: "engineering",
    automatable: true,
    effortHours: 4,
    milestone: "Offline bundles accessible on museum WiFi",
    blocking: false,
  },
  // Soft launch
  {
    id: "GR-16",
    phaseId: "soft_launch",
    title: "Staff testing",
    description: "Museum staff complete full tours and submit feedback. Min 5 staff participants.",
    owner: "shared",
    automatable: false,
    effortHours: 4,
    milestone: "≥5 staff tours completed, staff NPS ≥ 40",
    blocking: true,
  },
  {
    id: "GR-17",
    phaseId: "soft_launch",
    title: "Bug triage",
    description: "Address any bugs or content issues found during staff testing.",
    owner: "musestream",
    role: "engineering",
    automatable: false,
    effortHours: 4,
    milestone: "Zero critical bugs, all major bugs resolved",
    blocking: true,
  },
  // Go live
  {
    id: "GR-18",
    phaseId: "go_live",
    title: "Public launch",
    description: "Enable visitor access, verify analytics pipeline, send launch announcement.",
    owner: "musestream",
    role: "csm",
    automatable: true,
    effortHours: 2,
    milestone: "Tours live, first visitor tour started",
    blocking: true,
  },
  // Hypercare
  {
    id: "GR-19",
    phaseId: "hypercare",
    title: "Daily monitoring (week 1)",
    description: "CSM monitors visitor engagement, audio playback, and error rates daily.",
    owner: "musestream",
    role: "csm",
    automatable: true,
    effortHours: 5,
    milestone: "Week-1 report delivered to museum",
    blocking: false,
  },
  {
    id: "GR-20",
    phaseId: "hypercare",
    title: "Content optimization",
    description: "Analyze tour completion rates, identify drop-off stops, optimize scripts and pacing.",
    owner: "musestream",
    role: "content_lead",
    automatable: true,
    effortHours: 8,
    milestone: "Completion rate improved by ≥10%",
    blocking: false,
  },
  {
    id: "GR-21",
    phaseId: "hypercare",
    title: "Day-30 QBR",
    description: "Quarterly business review with museum leadership. Present engagement data, NPS, and growth plan.",
    owner: "shared",
    role: "csm",
    automatable: false,
    effortHours: 4,
    milestone: "QBR completed, next quarter goals set",
    blocking: true,
  },
];

// =============================================================================
// ENTERPRISE PLAYBOOK (White-Glove)
// =============================================================================

// Enterprise includes all Growth steps plus additional ones
const ENTERPRISE_EXTRA_STEPS: PlaybookStep[] = [
  {
    id: "EN-01",
    phaseId: "kickoff",
    title: "Executive alignment session",
    description: "VP-level meeting with museum C-suite to align on strategic goals, KPIs, and success criteria.",
    owner: "shared",
    role: "partnerships",
    automatable: false,
    effortHours: 4,
    milestone: "Strategic objectives documented and signed",
    blocking: true,
  },
  {
    id: "EN-02",
    phaseId: "integration",
    title: "Ticketing/POS integration",
    description: "Connect to museum's ticketing system for visitor attribution and in-app ticket purchase.",
    owner: "shared",
    role: "engineering",
    automatable: false,
    effortHours: 20,
    milestone: "End-to-end ticket purchase tested",
    blocking: false,
  },
  {
    id: "EN-03",
    phaseId: "integration",
    title: "White-label configuration",
    description: "Remove all MuseStream branding. Configure museum's brand assets, typography, and color system.",
    owner: "musestream",
    role: "engineering",
    automatable: true,
    effortHours: 8,
    milestone: "White-label approved by museum brand team",
    blocking: false,
  },
  {
    id: "EN-04",
    phaseId: "integration",
    title: "API access provisioning",
    description: "Set up API keys, rate limits, webhook endpoints, and documentation for museum's dev team.",
    owner: "musestream",
    role: "engineering",
    automatable: true,
    effortHours: 4,
    milestone: "Museum dev team makes first successful API call",
    blocking: false,
  },
  {
    id: "EN-05",
    phaseId: "soft_launch",
    title: "VIP preview event",
    description: "Invite museum donors and board members for a curated preview tour experience.",
    owner: "shared",
    role: "csm",
    automatable: false,
    effortHours: 8,
    milestone: "≥20 VIP attendees, event NPS ≥ 50",
    blocking: false,
  },
  {
    id: "EN-06",
    phaseId: "go_live",
    title: "Co-branded launch event",
    description: "Joint press release, social media campaign, and on-site launch event.",
    owner: "shared",
    role: "partnerships",
    automatable: false,
    effortHours: 16,
    milestone: "Press release published, ≥3 media mentions",
    blocking: false,
  },
];

// =============================================================================
// PLAYBOOK DEFINITIONS
// =============================================================================

export const PLAYBOOKS: Record<PartnerTierId, Playbook> = {
  explore: {
    tierId: "explore",
    name: "Explore — Self-Serve Playbook",
    description: "Automated onboarding for museums testing MuseStream. Minimal human touch, maximum speed.",
    totalEffortHours: EXPLORE_STEPS.reduce((sum, s) => sum + s.effortHours, 0),
    steps: EXPLORE_STEPS,
  },
  growth: {
    tierId: "growth",
    name: "Growth — Guided Playbook",
    description: "Structured 8-week onboarding with dedicated onboarding specialist. Includes custom voice, co-branding, and post-launch optimization.",
    totalEffortHours: GROWTH_STEPS.reduce((sum, s) => sum + s.effortHours, 0),
    steps: GROWTH_STEPS,
  },
  enterprise: {
    tierId: "enterprise",
    name: "Enterprise — White-Glove Playbook",
    description: "Full-service 12-week engagement with executive alignment, deep integrations, white-label, VIP preview, and co-branded launch event.",
    totalEffortHours: [...GROWTH_STEPS, ...ENTERPRISE_EXTRA_STEPS].reduce(
      (sum, s) => sum + s.effortHours, 0,
    ),
    steps: [...GROWTH_STEPS, ...ENTERPRISE_EXTRA_STEPS],
  },
};

// =============================================================================
// HELPERS
// =============================================================================

export function getPlaybook(tierId: PartnerTierId): Playbook {
  return PLAYBOOKS[tierId];
}

export function getStepsForPhase(
  tierId: PartnerTierId,
  phaseId: OnboardingPhaseId,
): PlaybookStep[] {
  return PLAYBOOKS[tierId].steps.filter((s) => s.phaseId === phaseId);
}

export function getBlockingSteps(tierId: PartnerTierId): PlaybookStep[] {
  return PLAYBOOKS[tierId].steps.filter((s) => s.blocking);
}

export function getMuseumOwnedSteps(tierId: PartnerTierId): PlaybookStep[] {
  return PLAYBOOKS[tierId].steps.filter((s) => s.owner === "museum");
}

export function getAutomatableSteps(tierId: PartnerTierId): PlaybookStep[] {
  return PLAYBOOKS[tierId].steps.filter((s) => s.automatable);
}

/** Estimate total museum effort (hours) for onboarding */
export function estimateMuseumEffort(tierId: PartnerTierId): number {
  return PLAYBOOKS[tierId].steps
    .filter((s) => s.owner === "museum" || s.owner === "shared")
    .reduce((sum, s) => sum + s.effortHours * (s.owner === "shared" ? 0.5 : 1), 0);
}

/** Estimate total MuseStream effort (hours) for onboarding */
export function estimateMuseStreamEffort(tierId: PartnerTierId): number {
  return PLAYBOOKS[tierId].steps
    .filter((s) => s.owner === "musestream" || s.owner === "shared")
    .reduce((sum, s) => sum + s.effortHours * (s.owner === "shared" ? 0.5 : 1), 0);
}
