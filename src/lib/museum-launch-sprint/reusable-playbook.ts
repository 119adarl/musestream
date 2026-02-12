/**
 * =============================================================================
 * REUSABLE PLAYBOOK — Templatized museum launch for the next 20 museums
 * =============================================================================
 *
 * This playbook captures the repeatable process, identifies what varies per museum,
 * and provides automation hooks to compress the sprint from 14 days toward 7 days
 * as the team gains experience.
 *
 * SECTIONS:
 *   1. Museum Intake Questionnaire   — What BD collects before sprint starts
 *   2. Sprint Variant Selection       — Adapt sprint based on museum archetype
 *   3. Automation Targets             — What to automate after museum #3
 *   4. Scaling Metrics                — Track efficiency as we repeat
 *   5. Museum Archetype Profiles      — Common patterns and their playbook tweaks
 *   6. Risk Library                   — Pre-catalogued risks with mitigations
 *   7. Staffing Model                 — How team scales from 1/month to 4/month
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type MuseumArchetype =
  | "large_encyclopedic"     // Met, Louvre, British Museum — huge collection, complex layout
  | "mid_specialty"          // Cooper Hewitt, MoMA — focused collection, clear themes
  | "small_boutique"         // House museums, single-artist museums — intimate, curated
  | "university_gallery"     // Teaching collections — scholarly focus, rotating exhibitions
  | "science_center"         // Interactive exhibits, living collections — different narration style
  | "historic_site";         // Historic houses, battlefields — narrative-driven, place-based

export type DataReadiness =
  | "api_ready"      // Museum has well-documented API (Met, AIC pattern)
  | "iiif_available"  // IIIF manifests exist (many European museums)
  | "website_only"    // No API/IIIF; need web scraping + manual enrichment
  | "minimal_digital" // Very little online presence; mostly manual ingestion
  | "partner_feed";   // Museum will provide a custom data feed

export type SprintVariant =
  | "standard_14day"     // Full 14-day sprint for first few museums
  | "accelerated_10day"  // After automation; skip manual steps
  | "express_7day"       // For api_ready museums after team has 5+ launches
  | "custom";            // Unusual museum requiring bespoke approach

export interface IntakeQuestion {
  id: string;
  category: "basic" | "data" | "content" | "logistics" | "partnership" | "technical";
  question: string;
  /** Why this matters for the sprint */
  rationale: string;
  /** Expected answer format */
  answerFormat: string;
  /** Is this blocking sprint start? */
  blocking: boolean;
  /** Default answer if museum can't provide */
  defaultAnswer?: string;
}

export interface SprintVariantConfig {
  variant: SprintVariant;
  archetype: MuseumArchetype;
  dataReadiness: DataReadiness;
  estimatedDays: number;
  /** Which standard sprint days can be compressed or skipped */
  compressedPhases: string[];
  /** Additional days needed (if any) */
  additionalPhases: string[];
  /** Prerequisites that must be met before sprint starts */
  prerequisites: string[];
}

export interface AutomationTarget {
  id: string;
  name: string;
  /** What is currently manual */
  currentProcess: string;
  /** What automation would look like */
  automatedProcess: string;
  /** Time saved per museum launch */
  timeSavedHours: number;
  /** When to build this (after how many museum launches) */
  buildAfterLaunch: number;
  /** Estimated build effort */
  buildEffortDays: number;
  /** Dependencies */
  dependencies: string[];
}

export interface ScalingMetric {
  id: string;
  name: string;
  description: string;
  /** Target for museum #1 */
  museumOneTarget: string;
  /** Target for museum #5 */
  museumFiveTarget: string;
  /** Target for museum #20 */
  museumTwentyTarget: string;
  /** How to measure */
  measurement: string;
}

export interface RiskLibraryEntry {
  id: string;
  riskName: string;
  description: string;
  probability: "high" | "medium" | "low";
  impact: "critical" | "high" | "medium" | "low";
  /** Which museum archetypes are most affected */
  affectedArchetypes: MuseumArchetype[];
  /** Pre-built mitigation */
  mitigation: string;
  /** Escalation path */
  escalation: string;
  /** When this was last seen */
  lastSeen?: string;
}

export interface StaffingModel {
  launchesPerMonth: number;
  requiredRoles: Array<{
    role: string;
    count: number;
    utilization: string;
    notes: string;
  }>;
  parallelization: string;
}

// =============================================================================
// MUSEUM INTAKE QUESTIONNAIRE
// =============================================================================

export const INTAKE_QUESTIONS: IntakeQuestion[] = [
  // ── Basic Info ─────────────────────────────────────────────
  { id: "iq_name", category: "basic", question: "Museum full legal name", rationale: "Required for partner agreement and app listing", answerFormat: "Text", blocking: true },
  { id: "iq_city", category: "basic", question: "City and country", rationale: "Determines locale, language priority, time zone", answerFormat: "City, Country", blocking: true },
  { id: "iq_size", category: "basic", question: "Approximate collection size (total objects and on-view objects)", rationale: "Determines if MIN_OBJECTS_FOR_TOUR (30) is feasible; affects sprint scope", answerFormat: "Number / Number", blocking: true },
  { id: "iq_archetype", category: "basic", question: "Museum type (encyclopedic, specialty, boutique, university, science, historic site)", rationale: "Drives sprint variant selection and narration style", answerFormat: "Select one", blocking: true },
  { id: "iq_floors", category: "basic", question: "Number of floors and approximate gallery count", rationale: "Affects route planning complexity and on-site validation time", answerFormat: "Floors: N, Galleries: ~N", blocking: false, defaultAnswer: "Unknown — will determine during data ingestion" },

  // ── Data ───────────────────────────────────────────────────
  { id: "iq_api", category: "data", question: "Does the museum have a public API? If so, documentation URL.", rationale: "API is fastest and most reliable ingestion path", answerFormat: "Yes/No + URL", blocking: false, defaultAnswer: "No" },
  { id: "iq_iiif", category: "data", question: "Does the museum publish IIIF manifests?", rationale: "IIIF is second-best ingestion path with standardized format", answerFormat: "Yes/No + URL", blocking: false, defaultAnswer: "No" },
  { id: "iq_website", category: "data", question: "Museum website URL (especially collections pages)", rationale: "Needed for web scraping fallback and data enrichment", answerFormat: "URL", blocking: true },
  { id: "iq_data_feed", category: "data", question: "Can the museum provide a structured data export (CSV, JSON, XML)?", rationale: "Custom feed can bypass API/IIIF issues", answerFormat: "Yes/No + format", blocking: false, defaultAnswer: "No" },
  { id: "iq_floor_plan", category: "data", question: "Can the museum provide a digital floor plan (PDF, image)?", rationale: "Floor plan required for wayfinding; otherwise must OCR or create manually", answerFormat: "Yes/No + format", blocking: false, defaultAnswer: "No — will attempt OCR from website" },

  // ── Content ────────────────────────────────────────────────
  { id: "iq_highlights", category: "content", question: "Top 10 must-see artworks/exhibits (the museum's crown jewels)", rationale: "These MUST be in every tour route; highest quality bar", answerFormat: "List of 10 with gallery locations", blocking: false, defaultAnswer: "Will determine from popularity data + museum website highlights" },
  { id: "iq_sensitive", category: "content", question: "Any culturally sensitive content, contested provenance, or content restrictions?", rationale: "Must handle with care in narration; may need special moderation", answerFormat: "Text description", blocking: false, defaultAnswer: "Unknown — will flag during moderation pass" },
  { id: "iq_languages", category: "content", question: "Priority languages beyond English", rationale: "Determines if multi-language generation is needed for launch", answerFormat: "List of languages", blocking: false, defaultAnswer: "English only for v1" },

  // ── Logistics ──────────────────────────────────────────────
  { id: "iq_visit_access", category: "logistics", question: "Can our team visit the museum for on-site testing? Any restrictions?", rationale: "On-site validation is critical for wayfinding and connectivity testing", answerFormat: "Yes + access details", blocking: true },
  { id: "iq_wifi", category: "logistics", question: "Does the museum have public WiFi? Approximate quality?", rationale: "Affects offline-first strategy and pre-cache requirements", answerFormat: "Yes/No + quality estimate", blocking: false, defaultAnswer: "Unknown — will test during on-site visit" },
  { id: "iq_qr_placement", category: "logistics", question: "Can the museum place QR codes at entrance and/or near objects?", rationale: "QR is primary entry mechanism for visitors", answerFormat: "Yes/No + details", blocking: false, defaultAnswer: "TBD — discuss during partner setup" },

  // ── Partnership ────────────────────────────────────────────
  { id: "iq_curator", category: "partnership", question: "Name and contact of curator who will review content", rationale: "Curator sign-off is launch blocker; need this person early", answerFormat: "Name, email, availability", blocking: true },
  { id: "iq_admin", category: "partnership", question: "Name and contact of museum admin for partner dashboard", rationale: "Need to set up admin account and dashboard access", answerFormat: "Name, email", blocking: false, defaultAnswer: "Same as curator contact" },
  { id: "iq_timeline", category: "partnership", question: "Museum's desired launch date or event tie-in", rationale: "Affects sprint scheduling and priority", answerFormat: "Date or 'ASAP'", blocking: false, defaultAnswer: "ASAP" },

  // ── Technical ──────────────────────────────────────────────
  { id: "iq_existing_app", category: "technical", question: "Does the museum have an existing audio guide or app?", rationale: "Competitor context; integration opportunity", answerFormat: "Yes/No + name", blocking: false, defaultAnswer: "No" },
  { id: "iq_branding", category: "technical", question: "Museum branding assets (logo, colors, fonts) for co-branded experience", rationale: "Partner museums expect branded experience", answerFormat: "Brand kit or URL", blocking: false, defaultAnswer: "Will use museum website for branding reference" },
];

// =============================================================================
// SPRINT VARIANT CONFIGURATIONS
// =============================================================================

export const SPRINT_VARIANTS: SprintVariantConfig[] = [
  {
    variant: "standard_14day",
    archetype: "large_encyclopedic",
    dataReadiness: "api_ready",
    estimatedDays: 14,
    compressedPhases: [],
    additionalPhases: [],
    prerequisites: ["Signed partner agreement", "Curator contact confirmed", "On-site visit scheduled"],
  },
  {
    variant: "standard_14day",
    archetype: "large_encyclopedic",
    dataReadiness: "website_only",
    estimatedDays: 16,
    compressedPhases: [],
    additionalPhases: ["Extra 2 days for scraping + manual enrichment (Day 2-3)"],
    prerequisites: ["Signed partner agreement", "Curator contact confirmed", "On-site visit scheduled", "Museum website mapped for scraping"],
  },
  {
    variant: "accelerated_10day",
    archetype: "mid_specialty",
    dataReadiness: "api_ready",
    estimatedDays: 10,
    compressedPhases: [
      "Data foundation: 2 days → 1 day (API already tested with similar museums)",
      "Tour generation: 3 days → 2 days (fewer objects = faster generation)",
      "Launch prep: 2 days → 1 day (analytics templates reused)",
    ],
    additionalPhases: [],
    prerequisites: ["Signed partner agreement", "Curator contact confirmed", "API tested pre-sprint", "On-site visit scheduled"],
  },
  {
    variant: "accelerated_10day",
    archetype: "mid_specialty",
    dataReadiness: "iiif_available",
    estimatedDays: 11,
    compressedPhases: [
      "Data foundation: 2 days → 1.5 days (IIIF is standardized)",
      "Tour generation: 3 days → 2 days (focused collection)",
    ],
    additionalPhases: [],
    prerequisites: ["Signed partner agreement", "IIIF manifest URL confirmed", "On-site visit scheduled"],
  },
  {
    variant: "express_7day",
    archetype: "small_boutique",
    dataReadiness: "api_ready",
    estimatedDays: 7,
    compressedPhases: [
      "Data foundation: 2 days → 0.5 day (small dataset, automated pipeline)",
      "Provenance: 2 days → 1 day (fewer objects)",
      "Tour generation: 3 days → 1.5 days (2 modes only, shorter tours)",
      "On-site: 2 days → 1 day (small venue)",
      "Moderation: 2 days → 1 day (curator and moderation same day)",
      "Launch prep: 2 days → 1 day (templates fully automated)",
    ],
    additionalPhases: [],
    prerequisites: ["Signed partner agreement", "Curator available same week", "Automated pipeline handles museum API", "Analytics template ready"],
  },
  {
    variant: "custom",
    archetype: "historic_site",
    dataReadiness: "minimal_digital",
    estimatedDays: 21,
    compressedPhases: [],
    additionalPhases: [
      "Extra 5 days for manual content creation (Day 1-5)",
      "Extra 2 days for place-based narration style development",
    ],
    prerequisites: ["Signed partner agreement", "On-site visit for content capture", "Curator available for extended collaboration", "Photography permissions"],
  },
];

// =============================================================================
// AUTOMATION TARGETS — Build these as launch count grows
// =============================================================================

export const AUTOMATION_TARGETS: AutomationTarget[] = [
  {
    id: "auto_provider_gen",
    name: "Auto-generate ingestion provider from API spec",
    currentProcess: "TL manually creates ContentIngestionProvider by reading API docs and writing code (4h)",
    automatedProcess: "Tool reads OpenAPI/Swagger spec → generates provider skeleton → TL reviews and fills gaps (1h)",
    timeSavedHours: 3,
    buildAfterLaunch: 3,
    buildEffortDays: 5,
    dependencies: ["Standard provider interface well-established"],
  },
  {
    id: "auto_quality_score",
    name: "Auto-run quality scoring on ingestion complete",
    currentProcess: "TL manually triggers quality scoring after ingestion (1h including setup)",
    automatedProcess: "Pipeline automatically runs quality scoring on successful ingestion; alerts if below threshold",
    timeSavedHours: 1,
    buildAfterLaunch: 2,
    buildEffortDays: 2,
    dependencies: ["Ingestion pipeline webhook/event system"],
  },
  {
    id: "auto_provenance",
    name: "Auto-generate provenance records from data sources",
    currentProcess: "AI engineer manually maps data sources to SourceType and calculates confidence (4h)",
    automatedProcess: "Pipeline auto-creates ContentProvenance on ingestion; maps DataSourceType → SourceType; auto-calculates confidence",
    timeSavedHours: 3,
    buildAfterLaunch: 3,
    buildEffortDays: 5,
    dependencies: ["Confidence scoring algorithm validated across 3+ museums"],
  },
  {
    id: "auto_route_planning",
    name: "Auto-generate tour routes from floor plan + objects",
    currentProcess: "AI engineer manually designs routes considering gallery layout (3h)",
    automatedProcess: "Algorithm generates optimal routes minimizing backtracking; respects floor/wing boundaries; outputs 3 variants automatically",
    timeSavedHours: 2.5,
    buildAfterLaunch: 5,
    buildEffortDays: 10,
    dependencies: ["Standardized floor plan data format", "Gallery → coordinate mapping"],
  },
  {
    id: "auto_pronunciation",
    name: "Pre-built pronunciation dictionary per language",
    currentProcess: "QA discovers pronunciation errors during listen-through; AI manually adds SSML fixes (3h)",
    automatedProcess: "Pronunciation dictionary auto-applied during TTS synthesis; curator can add entries via dashboard",
    timeSavedHours: 2.5,
    buildAfterLaunch: 4,
    buildEffortDays: 5,
    dependencies: ["Art-historical term database", "Museum-specific proper noun list"],
  },
  {
    id: "auto_checklist",
    name: "Automated launch checklist verification",
    currentProcess: "TL manually checks each item on launch checklist (2h)",
    automatedProcess: "Script queries databases, runs health checks, and auto-fills checklist status",
    timeSavedHours: 1.5,
    buildAfterLaunch: 2,
    buildEffortDays: 3,
    dependencies: ["All checklist items have programmatic verification methods"],
  },
  {
    id: "auto_analytics",
    name: "Auto-configure museum-specific analytics dashboard",
    currentProcess: "FE manually configures partner dashboard, events, and alerts (3h)",
    automatedProcess: "Dashboard template auto-generated when museum is created; events auto-tagged with museum_id",
    timeSavedHours: 2.5,
    buildAfterLaunch: 3,
    buildEffortDays: 5,
    dependencies: ["Dashboard template system", "Event schema v2 with museum_id partitioning"],
  },
  {
    id: "auto_launch_report",
    name: "Auto-generate 72h launch report from analytics",
    currentProcess: "PM manually compiles launch report from multiple dashboards (3h)",
    automatedProcess: "Scheduled job generates launch report template, fills metrics from analytics pipeline, emails to stakeholders",
    timeSavedHours: 2.5,
    buildAfterLaunch: 4,
    buildEffortDays: 5,
    dependencies: ["Analytics pipeline reliable", "Launch report template stable"],
  },
];

// =============================================================================
// SCALING METRICS — Track efficiency improvement
// =============================================================================

export const SCALING_METRICS: ScalingMetric[] = [
  { id: "sm_sprint_days", name: "Sprint Duration (days)", description: "Calendar days from kick-off to launch", museumOneTarget: "14 days", museumFiveTarget: "10 days", museumTwentyTarget: "7 days", measurement: "Calendar days between sprint start and feature flag enable" },
  { id: "sm_eng_hours", name: "Engineering Hours per Museum", description: "Total engineering person-hours per museum launch", museumOneTarget: "160 hours", museumFiveTarget: "100 hours", museumTwentyTarget: "60 hours", measurement: "Sum of tracked hours across all roles" },
  { id: "sm_data_ingestion", name: "Data Ingestion Time", description: "Time from kick-off to ingestion complete + quality scored", museumOneTarget: "16 hours", museumFiveTarget: "8 hours", museumTwentyTarget: "2 hours", measurement: "Elapsed hours from provider creation to quality report" },
  { id: "sm_tour_gen", name: "Tour Generation Time", description: "Time from provenance complete to all 5 tours generated + quality gated", museumOneTarget: "24 hours", museumFiveTarget: "12 hours", museumTwentyTarget: "4 hours", measurement: "Elapsed hours from provenance completion to all tours passing quality gate" },
  { id: "sm_onsite_issues", name: "On-Site Issue Rate", description: "% of stops that need fixes after on-site validation", museumOneTarget: "≤ 20%", museumFiveTarget: "≤ 10%", museumTwentyTarget: "≤ 5%", measurement: "Stops needing fixes / total stops" },
  { id: "sm_curator_rounds", name: "Curator Review Rounds", description: "Number of review rounds before curator sign-off", museumOneTarget: "≤ 3 rounds", museumFiveTarget: "≤ 2 rounds", museumTwentyTarget: "1 round", measurement: "Count of review sessions per museum" },
  { id: "sm_launch_quality", name: "Launch Quality Score", description: "72h launch report health score", museumOneTarget: "≥ 60", museumFiveTarget: "≥ 70", museumTwentyTarget: "≥ 80", measurement: "calculateLaunchHealth() on 72h report" },
  { id: "sm_parallel_launches", name: "Parallel Launches", description: "Museums in active sprint simultaneously", museumOneTarget: "1", museumFiveTarget: "2", museumTwentyTarget: "4", measurement: "Count of active sprint boards" },
];

// =============================================================================
// RISK LIBRARY — Pre-catalogued risks with mitigations
// =============================================================================

export const RISK_LIBRARY: RiskLibraryEntry[] = [
  { id: "risk_api_rate_limit", riskName: "API Rate Limiting", description: "Museum API has strict rate limits that slow ingestion", probability: "high", impact: "medium", affectedArchetypes: ["large_encyclopedic"], mitigation: "Implement exponential backoff; cache aggressively; request higher rate limits from museum tech team", escalation: "BD contacts museum tech lead for enterprise API access" },
  { id: "risk_no_api", riskName: "No API Available", description: "Museum has no API and no IIIF manifests", probability: "medium", impact: "high", affectedArchetypes: ["small_boutique", "historic_site", "university_gallery"], mitigation: "Activate web scraper; request structured data export from museum; manual ingestion for < 50 objects", escalation: "PM decides: manual ingestion (adds 2-3 days) or defer museum" },
  { id: "risk_gallery_reorganization", riskName: "Gallery Reorganization", description: "Museum reorganized galleries between data ingestion and on-site visit", probability: "medium", impact: "high", affectedArchetypes: ["large_encyclopedic", "mid_specialty"], mitigation: "Verify gallery layout during on-site visit (Day 8); build 2-day buffer for re-mapping", escalation: "TL rebuilds route plan; AI regenerates wayfinding text" },
  { id: "risk_curator_unavailable", riskName: "Curator Unavailable", description: "Museum curator cannot review content within sprint timeline", probability: "medium", impact: "critical", affectedArchetypes: ["large_encyclopedic", "mid_specialty", "university_gallery"], mitigation: "BD sends review package early (Day 4); escalate to museum director; offer asynchronous review", escalation: "PM decides: launch without full curator sign-off (with risk acceptance) or delay launch 3-5 days" },
  { id: "risk_low_data_quality", riskName: "Low Data Quality", description: "Ingested data has < 0.5 quality score (missing descriptions, no images, sparse metadata)", probability: "medium", impact: "high", affectedArchetypes: ["small_boutique", "historic_site", "university_gallery"], mitigation: "Enrich from Wikidata, Wikipedia, museum website; manual description writing for top 30 objects", escalation: "PM decides: accept lower quality (with quality warning to visitors) or invest in manual enrichment (adds 2-3 days)" },
  { id: "risk_tts_quality", riskName: "TTS Quality Issues", description: "TTS engine struggles with art-historical terms, foreign names, or museum-specific vocabulary", probability: "high", impact: "medium", affectedArchetypes: ["large_encyclopedic", "mid_specialty"], mitigation: "Pre-populate pronunciation dictionary; use SSML phoneme tags; test early (Day 6)", escalation: "AI evaluates alternative TTS provider for problematic terms" },
  { id: "risk_museum_wifi", riskName: "Poor Museum WiFi", description: "Museum has unreliable WiFi with dead zones in key galleries", probability: "high", impact: "medium", affectedArchetypes: ["large_encyclopedic", "historic_site"], mitigation: "Design for offline-first; pre-cache all audio at entrance; test on-site (Day 8)", escalation: "FE optimizes pre-cache strategy; PM communicates offline-first design to museum" },
  { id: "risk_artwork_loan", riskName: "Key Artwork on Loan", description: "One or more 'must-see' artworks are on loan to another institution", probability: "medium", impact: "medium", affectedArchetypes: ["large_encyclopedic", "mid_specialty"], mitigation: "Check artwork status during ingestion (isOnView); verify on-site; have alternate stops ready", escalation: "AI generates replacement stop narration; route plan adjusted" },
  { id: "risk_launch_low_traffic", riskName: "Low Launch Traffic", description: "Very few visitors use the tour in the first 72 hours", probability: "medium", impact: "low", affectedArchetypes: ["small_boutique", "university_gallery"], mitigation: "Coordinate launch with museum marketing; place QR codes prominently; BD requests museum social media promotion", escalation: "PM extends feedback collection period to 7 days; adjusts launch report expectations" },
];

// =============================================================================
// STAFFING MODELS — How team scales with launch volume
// =============================================================================

export const STAFFING_MODELS: StaffingModel[] = [
  {
    launchesPerMonth: 1,
    requiredRoles: [
      { role: "Tech Lead", count: 1, utilization: "60%", notes: "Also handles infra and deployment" },
      { role: "AI/Narration Engineer", count: 1, utilization: "70%", notes: "Tour generation, quality, TTS" },
      { role: "Frontend Engineer", count: 1, utilization: "40%", notes: "Analytics, dashboard, UX fixes" },
      { role: "QA Engineer", count: 1, utilization: "30%", notes: "On-site testing, device matrix; shared with other work" },
      { role: "Business Development", count: 1, utilization: "40%", notes: "Museum liaison, curator coordination" },
      { role: "Product Manager", count: 1, utilization: "30%", notes: "Scope, decisions, launch comms" },
    ],
    parallelization: "Sequential launches; one museum at a time",
  },
  {
    launchesPerMonth: 2,
    requiredRoles: [
      { role: "Tech Lead", count: 1, utilization: "80%", notes: "Stagger sprints; museum A in week 1-2, museum B in week 3-4" },
      { role: "AI/Narration Engineer", count: 1, utilization: "90%", notes: "Automation critical at this point" },
      { role: "Frontend Engineer", count: 1, utilization: "60%", notes: "Reuse templates across museums" },
      { role: "QA Engineer", count: 1, utilization: "50%", notes: "One on-site visit per 2 weeks" },
      { role: "Business Development", count: 1, utilization: "70%", notes: "Pipeline of museums; stagger intake meetings" },
      { role: "Product Manager", count: 1, utilization: "50%", notes: "Launch is more templated; less decision overhead" },
    ],
    parallelization: "Staggered launches; two museums overlap by 1 week",
  },
  {
    launchesPerMonth: 4,
    requiredRoles: [
      { role: "Tech Lead", count: 2, utilization: "80%", notes: "2 TLs running parallel sprints" },
      { role: "AI/Narration Engineer", count: 2, utilization: "85%", notes: "Heavy automation; engineers focus on edge cases" },
      { role: "Frontend Engineer", count: 1, utilization: "70%", notes: "Fully templated; mostly config" },
      { role: "QA Engineer", count: 2, utilization: "70%", notes: "2 QAs for overlapping on-site visits in different cities" },
      { role: "Business Development", count: 2, utilization: "80%", notes: "2 BDs managing partner pipelines in parallel" },
      { role: "Product Manager", count: 1, utilization: "60%", notes: "Process is well-defined; PM focuses on quality and escalations" },
    ],
    parallelization: "Fully parallel; 4 museums in various sprint phases simultaneously",
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Select sprint variant based on museum characteristics */
export function selectSprintVariant(archetype: MuseumArchetype, dataReadiness: DataReadiness, teamExperience: number): SprintVariantConfig | undefined {
  // After 5 launches with API-ready museums: express
  if (teamExperience >= 5 && dataReadiness === "api_ready" && (archetype === "small_boutique" || archetype === "university_gallery")) {
    return SPRINT_VARIANTS.find((v) => v.variant === "express_7day");
  }
  // After 3 launches with API/IIIF: accelerated
  if (teamExperience >= 3 && (dataReadiness === "api_ready" || dataReadiness === "iiif_available") && archetype === "mid_specialty") {
    return SPRINT_VARIANTS.find((v) => v.variant === "accelerated_10day" && v.dataReadiness === dataReadiness);
  }
  // Minimal digital: custom
  if (dataReadiness === "minimal_digital") {
    return SPRINT_VARIANTS.find((v) => v.variant === "custom");
  }
  // Default: standard
  return SPRINT_VARIANTS.find((v) => v.variant === "standard_14day" && v.dataReadiness === dataReadiness)
    || SPRINT_VARIANTS.find((v) => v.variant === "standard_14day");
}

/** Get blocking intake questions that must be answered before sprint */
export function getBlockingIntakeQuestions(): IntakeQuestion[] {
  return INTAKE_QUESTIONS.filter((q) => q.blocking);
}

/** Get automation targets that should be built by a given launch number */
export function getAutomationTargetsForLaunch(launchNumber: number): AutomationTarget[] {
  return AUTOMATION_TARGETS.filter((t) => t.buildAfterLaunch <= launchNumber);
}

/** Estimate total time saved by automation at a given launch number */
export function estimateTimeSaved(launchNumber: number): number {
  return AUTOMATION_TARGETS
    .filter((t) => t.buildAfterLaunch <= launchNumber)
    .reduce((sum, t) => sum + t.timeSavedHours, 0);
}

/** Get risks for a specific museum archetype */
export function getRisksForArchetype(archetype: MuseumArchetype): RiskLibraryEntry[] {
  return RISK_LIBRARY.filter((r) => r.affectedArchetypes.includes(archetype));
}

/** Get staffing model for a target launch rate */
export function getStaffingModel(launchesPerMonth: number): StaffingModel | undefined {
  return STAFFING_MODELS.find((m) => m.launchesPerMonth >= launchesPerMonth);
}

/** Calculate total automation build investment */
export function totalAutomationInvestmentDays(): number {
  return AUTOMATION_TARGETS.reduce((sum, t) => sum + t.buildEffortDays, 0);
}

/** Get scaling target for a given metric and museum number */
export function getScalingTarget(metricId: string, museumNumber: number): string | undefined {
  const metric = SCALING_METRICS.find((m) => m.id === metricId);
  if (!metric) return undefined;
  if (museumNumber <= 1) return metric.museumOneTarget;
  if (museumNumber <= 5) return metric.museumFiveTarget;
  return metric.museumTwentyTarget;
}
