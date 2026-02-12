/**
 * =============================================================================
 * SPRINT PLAN — 14-day zero-to-launch for a new museum
 * =============================================================================
 *
 * This sprint transforms a museum from "signed partner agreement" to
 * "live, premium-quality experience with analytics running" in exactly
 * 14 working days. Every hour is accounted for.
 *
 * SPRINT STRUCTURE:
 *   Day 1-2:   DATA FOUNDATION       Ingest, validate, score content
 *   Day 3-4:   PROVENANCE & MAPPING  Stop-level confidence, floor plans
 *   Day 5-7:   TOUR GENERATION       Solo/family/scholarly, quality gates
 *   Day 8-9:   ON-SITE VALIDATION    Walk-through, scan test, wayfinding
 *   Day 10-11: MODERATION & SIGN-OFF Curator review, moderation pass
 *   Day 12-13: LAUNCH PREP           Analytics, tracking, go-live
 *   Day 14:    LAUNCH DAY            Deploy, monitor, celebrate
 *   Day 15-19: POST-LAUNCH           Feedback capture, v2 improvements
 *
 * ROLES:
 *   TL    — Tech Lead (owns pipeline, deploys)
 *   AI    — AI/Narration Engineer (tour gen, quality)
 *   FE    — Frontend Engineer (UI, wayfinding, analytics)
 *   BD    — Business Development (museum liaison, curator coord)
 *   QA    — QA Engineer (on-site testing, device matrix)
 *   PM    — Product Manager (scope, decisions, launch comms)
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type SprintRole = "TL" | "AI" | "FE" | "BD" | "QA" | "PM";
export type TaskStatus = "not_started" | "in_progress" | "blocked" | "done" | "skipped";
export type TaskPriority = "P0_blocker" | "P1_critical" | "P2_important" | "P3_nice_to_have";
export type SprintPhase =
  | "data_foundation"
  | "provenance_mapping"
  | "tour_generation"
  | "onsite_validation"
  | "moderation_signoff"
  | "launch_prep"
  | "launch_day"
  | "post_launch";

export interface SprintTask {
  id: string;
  day: number;
  phase: SprintPhase;
  name: string;
  description: string;
  owner: SprintRole;
  /** Supporting roles */
  support: SprintRole[];
  priority: TaskPriority;
  estimatedHours: number;
  /** What must be true before this task starts */
  prerequisites: string[];
  /** Measurable output of this task */
  deliverable: string;
  /** How to verify this task is done */
  doneCondition: string;
  /** What to do if this task is blocked */
  blockMitigation: string;
  status: TaskStatus;
}

export interface SprintDay {
  day: number;
  date: string;
  phase: SprintPhase;
  theme: string;
  /** Morning standup focus */
  standupFocus: string;
  tasks: SprintTask[];
  /** End-of-day gate: what must be true to proceed */
  endOfDayGate: string;
  /** Risk to watch today */
  keyRisk: string;
}

export interface SprintConfig {
  museumId: string;
  museumName: string;
  startDate: string;
  teamMembers: Record<SprintRole, string>;
  /** Data source strategy */
  dataSource: "api" | "iiif" | "scrape" | "hybrid";
  /** Museum has provided curator contact? */
  curatorAvailable: boolean;
  /** On-site visit date (must be within sprint) */
  onsiteVisitDay: number;
  /** Target audience modes to generate */
  audienceModes: string[];
  /** Target languages */
  languages: string[];
}

// =============================================================================
// SPRINT PLAN (14 + 5 post-launch days)
// =============================================================================

export function generateSprintPlan(config: SprintConfig): SprintDay[] {
  const days: SprintDay[] = [
    // ══════════════════════════════════════════════════════════
    // DAY 1: DATA DISCOVERY & INGESTION
    // ══════════════════════════════════════════════════════════
    {
      day: 1,
      date: config.startDate,
      phase: "data_foundation",
      theme: "Get all museum data flowing into our pipeline",
      standupFocus: "Confirm data source access, kick off ingestion, identify gaps early",
      endOfDayGate: "Ingestion pipeline running; raw data count known; data source confirmed",
      keyRisk: "Museum API is rate-limited or requires auth we don't have yet",
      tasks: [
        {
          id: "d1_data_audit",
          day: 1, phase: "data_foundation",
          name: "Data Source Audit",
          description: "Identify all available data sources: official API, IIIF manifests, website scraping targets. Document endpoints, auth, rate limits, data format.",
          owner: "TL",
          support: ["BD"],
          priority: "P0_blocker",
          estimatedHours: 2,
          prerequisites: ["Signed partner agreement", "Museum technical contact info"],
          deliverable: "Data source audit document with endpoints, auth tokens, rate limits",
          doneCondition: "At least 1 data source confirmed accessible with test query returning data",
          blockMitigation: "If no API/IIIF: activate web scraper fallback immediately (add 1 day to schedule)",
          status: "not_started",
        },
        {
          id: "d1_provider_setup",
          day: 1, phase: "data_foundation",
          name: "Ingestion Provider Setup",
          description: "Configure or create ContentIngestionProvider for this museum. If existing provider (Met, AIC pattern), clone and adapt. If new, build from audit doc.",
          owner: "TL",
          support: [],
          priority: "P0_blocker",
          estimatedHours: 4,
          prerequisites: ["d1_data_audit"],
          deliverable: "Registered ContentIngestionProvider passing canHandle() and ingest()",
          doneCondition: "Provider registered in pipeline.ts; test ingest returns IngestionResult with objects",
          blockMitigation: "Use IIIF generic provider if API is complex; resort to manual ingestion for <50 objects",
          status: "not_started",
        },
        {
          id: "d1_run_ingestion",
          day: 1, phase: "data_foundation",
          name: "Run Full Ingestion",
          description: "Execute full content ingestion. Monitor for errors, warnings. Record object count, gallery count, image availability.",
          owner: "TL",
          support: ["AI"],
          priority: "P0_blocker",
          estimatedHours: 2,
          prerequisites: ["d1_provider_setup"],
          deliverable: "IngestionResult with stats: objects, galleries, on-view count, duration",
          doneCondition: "IngestionResult.success === true AND objects >= MIN_OBJECTS_FOR_TOUR (30)",
          blockMitigation: "If <30 objects: check isOnView filter; widen to include off-view; alert BD to get manual list from museum",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 2: DATA VALIDATION & QUALITY SCORING
    // ══════════════════════════════════════════════════════════
    {
      day: 2,
      date: "",
      phase: "data_foundation",
      theme: "Score data quality; fix gaps before building on bad foundations",
      standupFocus: "Review ingestion results, quality scores, and data gaps",
      endOfDayGate: "Quality score ≥ 0.6 (needs-review or better); sufficiency check passes",
      keyRisk: "Data quality too low — missing descriptions, no images, sparse metadata",
      tasks: [
        {
          id: "d2_sufficiency_check",
          day: 2, phase: "data_foundation",
          name: "Data Sufficiency Check",
          description: "Run checkDataSufficiency(). Verify MIN_OBJECTS (30), gallery diversity, website presence, API/IIIF availability.",
          owner: "TL",
          support: [],
          priority: "P0_blocker",
          estimatedHours: 1,
          prerequisites: ["d1_run_ingestion"],
          deliverable: "DataSufficiencyResult with isSufficient: true",
          doneCondition: "DataSufficiencyResult.isSufficient === true",
          blockMitigation: "If insufficient: BD contacts museum for supplementary data; TL runs scraper on museum website for additional objects",
          status: "not_started",
        },
        {
          id: "d2_quality_score",
          day: 2, phase: "data_foundation",
          name: "Content Quality Scoring",
          description: "Run quality scoring engine on ingested content. Evaluate: completeness, accuracy, freshness, coverage, imagery.",
          owner: "AI",
          support: ["TL"],
          priority: "P0_blocker",
          estimatedHours: 2,
          prerequisites: ["d2_sufficiency_check"],
          deliverable: "QualityReport with overall score, dimension breakdown, and recommendations",
          doneCondition: "QualityReport.recommendation !== 'insufficient' (score ≥ 0.5)",
          blockMitigation: "If insufficient: prioritize manual enrichment of top 30 objects; add descriptions from museum website; enrich from Wikidata",
          status: "not_started",
        },
        {
          id: "d2_dedup_clean",
          day: 2, phase: "data_foundation",
          name: "Deduplication & Data Cleaning",
          description: "Run deduplication on ingested objects. Clean formatting issues. Normalize artist names, dates, medium descriptions.",
          owner: "TL",
          support: [],
          priority: "P1_critical",
          estimatedHours: 2,
          prerequisites: ["d2_sufficiency_check"],
          deliverable: "Cleaned dataset with dedup report",
          doneCondition: "Zero duplicate objects; normalized fields pass validation",
          blockMitigation: "Manual dedup for <10 conflicts; automated for rest",
          status: "not_started",
        },
        {
          id: "d2_image_audit",
          day: 2, phase: "data_foundation",
          name: "Image Audit & Fallback",
          description: "Verify image URLs resolve (2xx status). For objects without images, check museum website and IIIF. Generate placeholder strategy.",
          owner: "FE",
          support: ["TL"],
          priority: "P1_critical",
          estimatedHours: 2,
          prerequisites: ["d1_run_ingestion"],
          deliverable: "Image audit report: % with images, broken URLs, fallback plan",
          doneCondition: "≥ 70% of on-view objects have working image URLs",
          blockMitigation: "If <70%: use museum website images (with permission); placeholder images for rest",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 3: PROVENANCE MAPPING
    // ══════════════════════════════════════════════════════════
    {
      day: 3,
      date: "",
      phase: "provenance_mapping",
      theme: "Build source attribution and confidence for every data point",
      standupFocus: "Review quality scores; begin provenance chain construction",
      endOfDayGate: "Every object has ≥ 1 ContentProvenance record; avg confidence ≥ 'medium'",
      keyRisk: "Source attribution incomplete — narration will use hedging language too heavily",
      tasks: [
        {
          id: "d3_provenance_gen",
          day: 3, phase: "provenance_mapping",
          name: "Generate Provenance Records",
          description: "For every ingested object, create ContentProvenance records. Map data source → SourceType. Calculate ConfidenceMetrics per field (title, date, artist, description).",
          owner: "AI",
          support: ["TL"],
          priority: "P0_blocker",
          estimatedHours: 4,
          prerequisites: ["d2_quality_score"],
          deliverable: "ContentProvenance records for all objects; confidence scores per field",
          doneCondition: "100% of objects have provenance; avg confidence.score ≥ 60",
          blockMitigation: "For objects with only 'unknown' sources: cross-reference with Wikidata/museum website; mark as 'low' and flag for curator",
          status: "not_started",
        },
        {
          id: "d3_confidence_map",
          day: 3, phase: "provenance_mapping",
          name: "Stop-Level Confidence Map",
          description: "Build per-stop confidence matrix: which facts are verified, high, medium, low, speculative. This drives language adaptation (hedging) during narration generation.",
          owner: "AI",
          support: [],
          priority: "P0_blocker",
          estimatedHours: 3,
          prerequisites: ["d3_provenance_gen"],
          deliverable: "Confidence map JSON: { stopId → { field → ConfidenceLevel } }",
          doneCondition: "Map covers all stops; no stop has > 50% 'low' or 'speculative' fields",
          blockMitigation: "If too many low-confidence stops: prioritize top-30 objects; drop lowest-confidence objects from tour plan",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 4: FLOOR PLAN & WAYFINDING
    // ══════════════════════════════════════════════════════════
    {
      day: 4,
      date: "",
      phase: "provenance_mapping",
      theme: "Map the physical museum: galleries, floors, optimal walking routes",
      standupFocus: "Provenance status; floor plan acquisition; route planning",
      endOfDayGate: "Floor plan ingested; gallery-to-object mapping complete; 3 tour routes planned",
      keyRisk: "Museum floor plan unavailable or outdated; gallery numbers don't match data",
      tasks: [
        {
          id: "d4_floor_plan",
          day: 4, phase: "provenance_mapping",
          name: "Floor Plan Ingestion",
          description: "Acquire museum floor plan (PDF/image from partner or website). Run floor-plan-ocr.ts to extract gallery locations. Verify gallery IDs match ingested data.",
          owner: "TL",
          support: ["BD"],
          priority: "P1_critical",
          estimatedHours: 3,
          prerequisites: ["d2_dedup_clean"],
          deliverable: "Parsed floor plan with gallery → floor/wing mapping",
          doneCondition: "≥ 80% of galleries in dataset map to floor plan locations",
          blockMitigation: "If no floor plan available: BD requests from museum; use Google Maps indoor maps; manual mapping on day 8 site visit",
          status: "not_started",
        },
        {
          id: "d4_route_plan",
          day: 4, phase: "provenance_mapping",
          name: "Tour Route Planning",
          description: "Design 3 tour routes optimized for walking distance: Quick (8-10 stops, 30min), Standard (12-15 stops, 45min), Deep Dive (18-22 stops, 75min). Minimize backtracking.",
          owner: "AI",
          support: ["FE"],
          priority: "P1_critical",
          estimatedHours: 3,
          prerequisites: ["d4_floor_plan"],
          deliverable: "3 route definitions with stop order and estimated walking time",
          doneCondition: "Each route visits stops in logical gallery order; no excessive backtracking",
          blockMitigation: "If floor plan mapping incomplete: use gallery-number ordering as proxy; refine during site visit",
          status: "not_started",
        },
        {
          id: "d4_curator_intro",
          day: 4, phase: "provenance_mapping",
          name: "Curator Introduction & Data Review",
          description: "BD introduces museum curator to MuseStream system. Share data quality report and confidence map. Schedule curator review session for Day 10-11.",
          owner: "BD",
          support: ["PM"],
          priority: "P1_critical",
          estimatedHours: 2,
          prerequisites: ["d3_confidence_map"],
          deliverable: "Curator briefing completed; review session scheduled",
          doneCondition: "Curator confirms availability for Day 10-11 review; receives confidence report",
          blockMitigation: "If curator unavailable: BD escalates to museum director; PM adjusts timeline +2 days",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 5: TOUR GENERATION — SOLO MODE
    // ══════════════════════════════════════════════════════════
    {
      day: 5,
      date: "",
      phase: "tour_generation",
      theme: "Generate solo adult tours across all 3 route lengths",
      standupFocus: "Provenance complete; start tour generation; quality gate expectations",
      endOfDayGate: "3 solo tours generated; all pass pre-delivery quality gate (score ≥ 60)",
      keyRisk: "Tour quality below threshold; hallucination in narration",
      tasks: [
        {
          id: "d5_solo_gen",
          day: 5, phase: "tour_generation",
          name: "Generate Solo Adult Tours",
          description: "Generate narration for 3 solo adult tours (quick/standard/deep_dive). Feed provenance data and confidence map into narration engine. Apply anti-hallucination policies.",
          owner: "AI",
          support: [],
          priority: "P0_blocker",
          estimatedHours: 5,
          prerequisites: ["d3_confidence_map", "d4_route_plan"],
          deliverable: "3 complete solo tours with narration text for every stop",
          doneCondition: "All 3 tours have narration for every planned stop; no empty stops",
          blockMitigation: "If generation fails on specific stops: check provenance data completeness; manually enrich data for failed stops and retry",
          status: "not_started",
        },
        {
          id: "d5_quality_gate",
          day: 5, phase: "tour_generation",
          name: "Quality Gate Pass (Solo)",
          description: "Run pre-delivery quality gate and full scan on all 3 solo tours. Check factuality, coherence, pacing, emotional arc, anti-hallucination.",
          owner: "AI",
          support: ["TL"],
          priority: "P0_blocker",
          estimatedHours: 2,
          prerequisites: ["d5_solo_gen"],
          deliverable: "GateResult for each tour: all pass (decision === 'pass' or 'pass_degraded')",
          doneCondition: "All tours score ≥ 60 composite; zero 'block' decisions; ≤ 2 major findings per tour",
          blockMitigation: "If blocked: identify failing dimension; regenerate failed stops; if systemic: review prompt template and provenance data",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 6: TOUR GENERATION — FAMILY & SCHOLARLY MODES
    // ══════════════════════════════════════════════════════════
    {
      day: 6,
      date: "",
      phase: "tour_generation",
      theme: "Generate family and scholarly mode tours; TTS audio synthesis",
      standupFocus: "Solo tour quality results; begin multi-mode generation",
      endOfDayGate: "Family + scholarly tours pass quality gates; TTS synthesis started",
      keyRisk: "Family tone too childish or scholarly too dense; TTS voice mismatch",
      tasks: [
        {
          id: "d6_family_gen",
          day: 6, phase: "tour_generation",
          name: "Generate Family Mode Tours",
          description: "Generate family narration for standard route (12-15 stops). Age-adaptive tone (8-11 default). Add wonder hooks, discovery questions, simplified vocabulary.",
          owner: "AI",
          support: [],
          priority: "P0_blocker",
          estimatedHours: 3,
          prerequisites: ["d5_quality_gate"],
          deliverable: "1 family tour with age-adaptive narration for all stops",
          doneCondition: "Family tour passes quality gate with pacing_fit score ≥ 65 for family mode",
          blockMitigation: "If family tone scores low: adjust narrative policy formality/humor settings; regenerate",
          status: "not_started",
        },
        {
          id: "d6_scholarly_gen",
          day: 6, phase: "tour_generation",
          name: "Generate Scholarly Mode Tour",
          description: "Generate expert/scholarly narration for deep_dive route. Full provenance citations, technical vocabulary, art-historical context, comparative references.",
          owner: "AI",
          support: [],
          priority: "P0_blocker",
          estimatedHours: 3,
          prerequisites: ["d5_quality_gate"],
          deliverable: "1 scholarly tour with citations and technical depth for all stops",
          doneCondition: "Scholarly tour passes quality gate; factuality score ≥ 75; all claims have provenance links",
          blockMitigation: "If factuality score low: review provenance links; add academic sources; tighten anti-hallucination policy",
          status: "not_started",
        },
        {
          id: "d6_tts_synthesis",
          day: 6, phase: "tour_generation",
          name: "TTS Audio Synthesis (Batch)",
          description: "Synthesize audio for all 5 tour variants (3 solo + 1 family + 1 scholarly). Select appropriate TTS voice per mode. Batch synthesis via TTS pipeline.",
          owner: "TL",
          support: ["AI"],
          priority: "P1_critical",
          estimatedHours: 3,
          prerequisites: ["d6_family_gen", "d6_scholarly_gen"],
          deliverable: "Audio files for all stops across all 5 tours",
          doneCondition: "Audio exists for every stop; no synthesis errors; audio duration matches expected range per stop",
          blockMitigation: "If TTS fails on specific stops: retry with simplified text; fallback to different TTS provider",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 7: TOUR POLISH & INTERNAL REVIEW
    // ══════════════════════════════════════════════════════════
    {
      day: 7,
      date: "",
      phase: "tour_generation",
      theme: "Listen to every tour end-to-end; fix issues; internal review",
      standupFocus: "TTS quality; full tour listen-through results; internal review prep",
      endOfDayGate: "Team has listened to all tours; issue list < 10 items; all P0 issues resolved",
      keyRisk: "TTS pronunciation errors on proper nouns (artist names, artwork titles)",
      tasks: [
        {
          id: "d7_listen_through",
          day: 7, phase: "tour_generation",
          name: "Full Tour Listen-Through",
          description: "Each team member listens to at least 1 complete tour. Log issues: pronunciation errors, awkward phrasing, pacing problems, factual concerns, audio quality.",
          owner: "QA",
          support: ["AI", "PM", "BD"],
          priority: "P0_blocker",
          estimatedHours: 4,
          prerequisites: ["d6_tts_synthesis"],
          deliverable: "Issue log spreadsheet with severity, stop ID, and description for each issue",
          doneCondition: "All 5 tours listened to; issues logged with severity; P0 issues identified",
          blockMitigation: "If too many issues (>20): prioritize standard solo tour first; defer deep-dive fixes to post-launch",
          status: "not_started",
        },
        {
          id: "d7_pronunciation_fix",
          day: 7, phase: "tour_generation",
          name: "Pronunciation & TTS Fixes",
          description: "Fix TTS pronunciation for proper nouns (add SSML phoneme tags). Re-synthesize affected stops. Verify audio quality.",
          owner: "AI",
          support: ["TL"],
          priority: "P0_blocker",
          estimatedHours: 3,
          prerequisites: ["d7_listen_through"],
          deliverable: "Updated audio files with pronunciation fixes applied",
          doneCondition: "All P0 pronunciation issues resolved; re-synthesis complete",
          blockMitigation: "For stubborn pronunciation: use alternative spelling in TTS input; add to pronunciation dictionary",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 8: ON-SITE VALIDATION — WALK-THROUGH
    // ══════════════════════════════════════════════════════════
    {
      day: 8,
      date: "",
      phase: "onsite_validation",
      theme: "Physically walk the museum with MuseStream running",
      standupFocus: "On-site visit logistics; device preparation; test scripts ready",
      endOfDayGate: "Standard tour walked end-to-end; wayfinding accuracy ≥ 85%; connectivity notes captured",
      keyRisk: "Gallery locations don't match data; WiFi dead zones; QR scan failures",
      tasks: [
        {
          id: "d8_device_prep",
          day: 8, phase: "onsite_validation",
          name: "Device Preparation",
          description: "Prepare test devices: 2 iPhones (latest + older), 2 Android phones (flagship + budget). Pre-load app build. Verify offline cache works. Charge all devices.",
          owner: "QA",
          support: ["FE"],
          priority: "P0_blocker",
          estimatedHours: 1,
          prerequisites: ["d7_pronunciation_fix"],
          deliverable: "4 devices prepared, charged, app installed, offline cache loaded",
          doneCondition: "App launches and plays audio on all 4 devices",
          blockMitigation: "If device issue: use available devices; minimum 1 iOS + 1 Android required",
          status: "not_started",
        },
        {
          id: "d8_walkthrough",
          day: 8, phase: "onsite_validation",
          name: "Full Museum Walk-Through",
          description: "Walk the standard tour (12-15 stops) physically in the museum. At each stop: verify artwork is present and matches data, test audio playback, check wayfinding directions, note WiFi signal strength.",
          owner: "QA",
          support: ["BD", "PM"],
          priority: "P0_blocker",
          estimatedHours: 4,
          prerequisites: ["d8_device_prep"],
          deliverable: "Walk-through report: per-stop pass/fail, wayfinding accuracy, connectivity map, photo evidence",
          doneCondition: "≥ 85% of stops: artwork present AND audio plays AND wayfinding correct",
          blockMitigation: "If artwork moved/removed: update data and regenerate affected stop narration; if connectivity issues: test offline mode",
          status: "not_started",
        },
        {
          id: "d8_connectivity_map",
          day: 8, phase: "onsite_validation",
          name: "Connectivity & Performance Mapping",
          description: "At each gallery: measure WiFi speed (speed test), cellular signal, note dead zones. Test offline fallback at worst-connectivity gallery.",
          owner: "QA",
          support: ["FE"],
          priority: "P1_critical",
          estimatedHours: 2,
          prerequisites: ["d8_walkthrough"],
          deliverable: "Connectivity heat map: gallery → signal strength → offline readiness",
          doneCondition: "All galleries mapped; offline mode tested in worst gallery; pre-fetch strategy confirmed",
          blockMitigation: "If widespread dead zones: ensure offline pre-cache is triggered at museum entrance WiFi",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 9: ON-SITE FIXES & SCAN TESTING
    // ══════════════════════════════════════════════════════════
    {
      day: 9,
      date: "",
      phase: "onsite_validation",
      theme: "Fix all on-site issues; test QR scan entry flow; family mode walk-through",
      standupFocus: "Walk-through results; critical on-site issues; today's fix priorities",
      endOfDayGate: "All P0 on-site issues fixed; QR scan works; family tour tested at museum",
      keyRisk: "Too many issues found on-site to fix in one day",
      tasks: [
        {
          id: "d9_onsite_fixes",
          day: 9, phase: "onsite_validation",
          name: "On-Site Issue Fixes",
          description: "Fix all P0 and P1 issues from walk-through: update gallery locations, fix wayfinding text, adjust audio for noisy galleries, update artwork status (on-view changes).",
          owner: "TL",
          support: ["AI", "FE"],
          priority: "P0_blocker",
          estimatedHours: 4,
          prerequisites: ["d8_walkthrough"],
          deliverable: "Patched dataset and regenerated narration for affected stops",
          doneCondition: "All P0 on-site issues resolved; P1 issues documented with timeline",
          blockMitigation: "If fix requires re-generation: AI prioritizes affected stops; fast-path quality gate (pre-delivery only)",
          status: "not_started",
        },
        {
          id: "d9_qr_scan",
          day: 9, phase: "onsite_validation",
          name: "QR Scan & Entry Flow Test",
          description: "Test the complete visitor entry flow: scan QR code at entrance → app opens → museum detected → tour selection → first stop plays. Test on all 4 devices.",
          owner: "QA",
          support: ["FE", "BD"],
          priority: "P0_blocker",
          estimatedHours: 2,
          prerequisites: ["d9_onsite_fixes"],
          deliverable: "QR flow test results: time-to-first-audio, success rate, error logs",
          doneCondition: "QR → first audio plays in < 30 seconds on all devices; 100% success rate across 4 devices",
          blockMitigation: "If QR fails: test deep link fallback; verify museum page loads; check app store redirect",
          status: "not_started",
        },
        {
          id: "d9_family_walkthrough",
          day: 9, phase: "onsite_validation",
          name: "Family Mode Museum Walk-Through",
          description: "Walk family tour (standard route) with at least one child-age tester if available. Evaluate: is language age-appropriate? Are discovery questions engaging? Is pacing comfortable for families?",
          owner: "QA",
          support: ["PM"],
          priority: "P1_critical",
          estimatedHours: 2,
          prerequisites: ["d9_onsite_fixes"],
          deliverable: "Family mode on-site evaluation notes",
          doneCondition: "Family tour flows naturally in museum; no confusing wayfinding; audio length appropriate at each stop",
          blockMitigation: "If child tester unavailable: team members evaluate with family-mode criteria checklist",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 10: MODERATION PASS
    // ══════════════════════════════════════════════════════════
    {
      day: 10,
      date: "",
      phase: "moderation_signoff",
      theme: "Automated moderation + internal content review",
      standupFocus: "On-site fixes complete; begin moderation; prepare for curator review",
      endOfDayGate: "Moderation pass complete; zero critical findings; curator review package sent",
      keyRisk: "Moderation flags culturally sensitive content that needs human judgment",
      tasks: [
        {
          id: "d10_auto_moderation",
          day: 10, phase: "moderation_signoff",
          name: "Automated Moderation Pass",
          description: "Run AI content moderation on all narration text: check for bias, cultural insensitivity, factual red flags, inappropriate content. Flag items needing human review.",
          owner: "AI",
          support: [],
          priority: "P0_blocker",
          estimatedHours: 2,
          prerequisites: ["d9_onsite_fixes"],
          deliverable: "Moderation report: items per severity (critical/warning/info), flagged content with context",
          doneCondition: "Zero critical moderation flags remaining; warnings documented with accept/fix decisions",
          blockMitigation: "If critical flag on factual content: verify with provenance source; if cultural sensitivity: route to curator for Day 11 review",
          status: "not_started",
        },
        {
          id: "d10_internal_review",
          day: 10, phase: "moderation_signoff",
          name: "Internal Content Review",
          description: "PM and BD review all tour narration for brand voice, museum-appropriateness, and visitor experience quality. Focus on first 3 stops of each tour (first impression).",
          owner: "PM",
          support: ["BD"],
          priority: "P1_critical",
          estimatedHours: 3,
          prerequisites: ["d10_auto_moderation"],
          deliverable: "Internal review signoff with change requests (if any)",
          doneCondition: "PM and BD approve all tours; change requests are P2 or lower",
          blockMitigation: "If significant changes needed: AI fast-tracks regeneration; re-run moderation on changed content",
          status: "not_started",
        },
        {
          id: "d10_curator_package",
          day: 10, phase: "moderation_signoff",
          name: "Prepare Curator Review Package",
          description: "Package for museum curator: narration transcripts (all modes), provenance report, confidence map, moderation results, flagged items for curator judgment.",
          owner: "BD",
          support: ["AI"],
          priority: "P0_blocker",
          estimatedHours: 2,
          prerequisites: ["d10_internal_review"],
          deliverable: "Curator review package (PDF + dashboard access link)",
          doneCondition: "Package delivered to curator with clear instructions and 24h response deadline",
          blockMitigation: "If curator unresponsive: BD calls directly; PM escalates to museum admin contact",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 11: CURATOR SIGN-OFF
    // ══════════════════════════════════════════════════════════
    {
      day: 11,
      date: "",
      phase: "moderation_signoff",
      theme: "Get curator approval; apply final corrections; content freeze",
      standupFocus: "Curator feedback status; final corrections plan; content freeze target",
      endOfDayGate: "Curator sign-off received; all curator corrections applied; content frozen",
      keyRisk: "Curator requests major changes that require regeneration of entire tours",
      tasks: [
        {
          id: "d11_curator_session",
          day: 11, phase: "moderation_signoff",
          name: "Curator Review Session",
          description: "Live session with museum curator: walk through flagged items, review scholarly tour for factual accuracy, approve family mode tone, sign off on confidence levels.",
          owner: "BD",
          support: ["AI", "PM"],
          priority: "P0_blocker",
          estimatedHours: 3,
          prerequisites: ["d10_curator_package"],
          deliverable: "Curator feedback document: approved items, requested changes, blocking issues",
          doneCondition: "Curator provides explicit approval or a bounded list of required changes (≤ 15 items)",
          blockMitigation: "If curator has >15 changes: negotiate priority order; apply top 15 now; remainder in v2 (Day 15-19)",
          status: "not_started",
        },
        {
          id: "d11_apply_corrections",
          day: 11, phase: "moderation_signoff",
          name: "Apply Curator Corrections",
          description: "Implement all curator-requested changes. Regenerate affected stops. Re-run quality gate on changed content. Re-synthesize TTS for changed stops.",
          owner: "AI",
          support: ["TL"],
          priority: "P0_blocker",
          estimatedHours: 4,
          prerequisites: ["d11_curator_session"],
          deliverable: "Updated tours with all curator corrections applied; quality gate re-passed",
          doneCondition: "All curator-requested changes applied; quality gate passes; curator confirms via email",
          blockMitigation: "If regeneration breaks other content: targeted fix only on changed stops; avoid full regeneration",
          status: "not_started",
        },
        {
          id: "d11_content_freeze",
          day: 11, phase: "moderation_signoff",
          name: "Content Freeze",
          description: "Lock all content. No more narration changes after this point. Tag content version in system. Document final tour stats.",
          owner: "TL",
          support: ["PM"],
          priority: "P0_blocker",
          estimatedHours: 1,
          prerequisites: ["d11_apply_corrections"],
          deliverable: "Content version tag; freeze confirmation; final tour stats document",
          doneCondition: "Content version locked; all team members notified; no changes without PM approval",
          blockMitigation: "If late-breaking curator feedback arrives after freeze: evaluate severity; only unfreeze for factual errors",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 12: ANALYTICS & TRACKING SETUP
    // ══════════════════════════════════════════════════════════
    {
      day: 12,
      date: "",
      phase: "launch_prep",
      theme: "Wire up analytics, conversion tracking, partner dashboard, and monitoring",
      standupFocus: "Content frozen; focus shifts to measurement infrastructure",
      endOfDayGate: "Analytics events firing; partner dashboard shows test data; monitoring alerts configured",
      keyRisk: "Event tracking misconfigured; missing critical events",
      tasks: [
        {
          id: "d12_analytics_setup",
          day: 12, phase: "launch_prep",
          name: "Analytics Event Instrumentation",
          description: "Verify all event contracts fire correctly for this museum: tour.started, tour.completed, stop.audio.play, partner.tour_served. Validate event properties include correct museum_id.",
          owner: "FE",
          support: ["TL"],
          priority: "P0_blocker",
          estimatedHours: 3,
          prerequisites: ["d11_content_freeze"],
          deliverable: "Event validation report: all contracted events firing with correct properties",
          doneCondition: "All 6 critical events verified in staging; correct museum_id and partner_id in properties",
          blockMitigation: "If events not firing: check SDK integration; verify collector endpoint; test with manual event dispatch",
          status: "not_started",
        },
        {
          id: "d12_partner_dashboard",
          day: 12, phase: "launch_prep",
          name: "Partner Dashboard Configuration",
          description: "Configure partner dashboard for this museum: tour counts, completion rates, visitor engagement, NPS placeholder. Verify museum admin can log in.",
          owner: "FE",
          support: ["BD"],
          priority: "P1_critical",
          estimatedHours: 2,
          prerequisites: ["d12_analytics_setup"],
          deliverable: "Partner dashboard live with test data; admin login verified",
          doneCondition: "Museum admin can log in and see dashboard with sample data",
          blockMitigation: "If dashboard issues: provide temporary Grafana access as fallback",
          status: "not_started",
        },
        {
          id: "d12_conversion_tracking",
          day: 12, phase: "launch_prep",
          name: "Conversion Tracking & Paywall Setup",
          description: "Configure paywall triggers for this museum (value moment after 3rd stop audio). Set up checkout.started and checkout.completed tracking. Verify free→paid flow works end-to-end.",
          owner: "FE",
          support: ["TL"],
          priority: "P1_critical",
          estimatedHours: 2,
          prerequisites: ["d12_analytics_setup"],
          deliverable: "Conversion funnel verified: paywall → checkout → payment → confirmation",
          doneCondition: "Test purchase completes successfully; all conversion events tracked",
          blockMitigation: "If payment flow fails: verify Stripe config for this museum; test with test card",
          status: "not_started",
        },
        {
          id: "d12_monitoring",
          day: 12, phase: "launch_prep",
          name: "Monitoring & Alerts",
          description: "Configure museum-specific alert rules: zero tours alert (if no tours for 4h during museum hours), error rate spike for this museum's endpoints, TTS failure alert.",
          owner: "TL",
          support: [],
          priority: "P1_critical",
          estimatedHours: 1,
          prerequisites: [],
          deliverable: "Museum-specific alert rules active in monitoring system",
          doneCondition: "Test alert fires and routes to on-call; alert includes museum name and dashboard link",
          blockMitigation: "If alert system issues: set up manual Slack alert as temporary fallback",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 13: LAUNCH REHEARSAL
    // ══════════════════════════════════════════════════════════
    {
      day: 13,
      date: "",
      phase: "launch_prep",
      theme: "Full dress rehearsal: pretend it's launch day",
      standupFocus: "Final checklist review; launch rehearsal plan; comms prep",
      endOfDayGate: "Launch rehearsal complete; all checklist items green; launch comms ready",
      keyRisk: "Rehearsal reveals a blocker that can't be fixed in 1 day",
      tasks: [
        {
          id: "d13_rehearsal",
          day: 13, phase: "launch_prep",
          name: "Launch Rehearsal (End-to-End)",
          description: "Simulate launch: deploy to production (feature-flagged), run through visitor flow from QR scan → tour select → audio play → completion → rating. Verify analytics appear in real-time dashboard.",
          owner: "QA",
          support: ["TL", "FE", "AI"],
          priority: "P0_blocker",
          estimatedHours: 3,
          prerequisites: ["d12_analytics_setup", "d12_conversion_tracking"],
          deliverable: "Rehearsal report: pass/fail per checklist item; real-time dashboard screenshot",
          doneCondition: "Full visitor flow works in production (feature-flagged); analytics visible within 60 seconds",
          blockMitigation: "If blocker found: all hands on fix; PM makes ship/no-ship decision by 4pm",
          status: "not_started",
        },
        {
          id: "d13_launch_comms",
          day: 13, phase: "launch_prep",
          name: "Launch Communications Prep",
          description: "Prepare: museum partner launch email, QR code materials for museum to print, app store listing update (add museum to description), internal announcement.",
          owner: "PM",
          support: ["BD"],
          priority: "P1_critical",
          estimatedHours: 2,
          prerequisites: [],
          deliverable: "Launch comms package: partner email, QR materials, app store text, internal Slack announcement",
          doneCondition: "All comms materials reviewed by BD; QR code tested; partner email approved by museum contact",
          blockMitigation: "If museum delays approval: launch without external comms; add comms within 48h",
          status: "not_started",
        },
        {
          id: "d13_rollback_plan",
          day: 13, phase: "launch_prep",
          name: "Rollback Plan Documentation",
          description: "Document rollback procedure: how to disable museum in feature flag, revert content, notify museum. Assign on-call responsibilities for launch day.",
          owner: "TL",
          support: ["PM"],
          priority: "P1_critical",
          estimatedHours: 1,
          prerequisites: [],
          deliverable: "Rollback runbook; on-call rotation for launch day + 48h",
          doneCondition: "Rollback tested in staging; on-call rotation confirmed; runbook reviewed",
          blockMitigation: "Feature flag provides instant rollback; no complex procedure needed",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 14: LAUNCH DAY
    // ══════════════════════════════════════════════════════════
    {
      day: 14,
      date: "",
      phase: "launch_day",
      theme: "Go live. Monitor. Celebrate.",
      standupFocus: "Final go/no-go decision; launch sequence; monitoring plan",
      endOfDayGate: "Museum live and serving real visitors; zero P0 issues in first 4 hours",
      keyRisk: "Unexpected production issue under real visitor load",
      tasks: [
        {
          id: "d14_go_nogo",
          day: 14, phase: "launch_day",
          name: "Go/No-Go Decision",
          description: "PM reviews full launch checklist with team. Every P0 item must be green. Make explicit go/no-go call. Document decision and any accepted risks.",
          owner: "PM",
          support: ["TL", "AI", "FE", "BD", "QA"],
          priority: "P0_blocker",
          estimatedHours: 0.5,
          prerequisites: ["d13_rehearsal"],
          deliverable: "Go/No-Go decision document signed by PM and TL",
          doneCondition: "Explicit 'GO' decision with all P0 items green, or 'NO-GO' with remediation plan",
          blockMitigation: "If no-go: schedule remediation day (Day 14 becomes fix day; launch shifts to Day 15)",
          status: "not_started",
        },
        {
          id: "d14_deploy",
          day: 14, phase: "launch_day",
          name: "Production Deploy & Feature Flag On",
          description: "Remove feature flag for this museum. Deploy any final config. Verify in production. Send first real test visit through the system.",
          owner: "TL",
          support: ["FE"],
          priority: "P0_blocker",
          estimatedHours: 1,
          prerequisites: ["d14_go_nogo"],
          deliverable: "Museum live in production; first real analytics event received",
          doneCondition: "Feature flag enabled; first tour.started event appears in real-time dashboard",
          blockMitigation: "If deploy fails: rollback immediately; diagnose in staging; re-attempt within 2h",
          status: "not_started",
        },
        {
          id: "d14_monitor",
          day: 14, phase: "launch_day",
          name: "Launch Monitoring (4-Hour Watch)",
          description: "Team monitors for 4 hours: real-time dashboard, error alerts, partner dashboard data flow. Track first 10 real visitor tours. Note any issues.",
          owner: "TL",
          support: ["QA", "AI"],
          priority: "P0_blocker",
          estimatedHours: 4,
          prerequisites: ["d14_deploy"],
          deliverable: "4-hour monitoring log: visitor count, errors, tour completions, notable issues",
          doneCondition: "Zero P0 issues after 4 hours of real traffic; completion rate > 50% for first visitors",
          blockMitigation: "If P0 issue: activate rollback plan; fix and re-deploy; extend monitoring window",
          status: "not_started",
        },
        {
          id: "d14_notify",
          day: 14, phase: "launch_day",
          name: "Launch Notifications",
          description: "Send launch comms: museum partner congratulations email, internal Slack announcement, update app store listing, post to company blog (if applicable).",
          owner: "PM",
          support: ["BD"],
          priority: "P2_important",
          estimatedHours: 1,
          prerequisites: ["d14_monitor"],
          deliverable: "All launch comms sent; museum partner confirms receipt",
          doneCondition: "Partner email sent; internal announcement posted; app store updated",
          blockMitigation: "If issues during monitoring: delay external comms until stable",
          status: "not_started",
        },
      ],
    },

    // ══════════════════════════════════════════════════════════
    // DAY 15-19: POST-LAUNCH FEEDBACK & V2
    // ══════════════════════════════════════════════════════════
    {
      day: 15,
      date: "",
      phase: "post_launch",
      theme: "Capture feedback; analyze data; plan and ship v2 improvements",
      standupFocus: "Launch metrics review; visitor feedback; v2 priority list",
      endOfDayGate: "Feedback collection system active; v2 improvement list prioritized",
      keyRisk: "Low visitor volume makes feedback statistically meaningless",
      tasks: [
        {
          id: "d15_feedback_setup",
          day: 15, phase: "post_launch",
          name: "Feedback Collection Activation",
          description: "Enable post-tour rating prompt. Set up feedback aggregation. Configure curator feedback channel. Monitor app store for new reviews mentioning this museum.",
          owner: "PM",
          support: ["FE"],
          priority: "P1_critical",
          estimatedHours: 2,
          prerequisites: ["d14_deploy"],
          deliverable: "Feedback pipeline active: in-app rating, curator channel, app store monitoring",
          doneCondition: "First visitor rating received in dashboard",
          blockMitigation: "If no ratings: check prompt trigger; ensure it appears after tour completion",
          status: "not_started",
        },
        {
          id: "d15_72h_report",
          day: 15, phase: "post_launch",
          name: "72-Hour Launch Report",
          description: "Generate launch report: visitor count, tour starts, completion rate, average rating, conversion rate, error count, partner dashboard activity. Compare to targets.",
          owner: "PM",
          support: ["TL"],
          priority: "P0_blocker",
          estimatedHours: 2,
          prerequisites: ["d14_monitor"],
          deliverable: "72-hour launch report (see launch-report.ts template)",
          doneCondition: "Report generated with all KPIs; shared with team and museum partner",
          blockMitigation: "If data insufficient: extend to 7-day report; note low-volume caveat",
          status: "not_started",
        },
        {
          id: "d15_v2_plan",
          day: 15, phase: "post_launch",
          name: "V2 Improvement Planning",
          description: "Compile all feedback: visitor ratings, on-site notes, curator requests, analytics insights, monitoring logs. Prioritize into v2 improvement list. Target: ship v2 by Day 19.",
          owner: "PM",
          support: ["AI", "QA"],
          priority: "P1_critical",
          estimatedHours: 2,
          prerequisites: ["d15_72h_report"],
          deliverable: "V2 improvement list: ranked by impact with effort estimates",
          doneCondition: "Top 5 improvements identified; owners assigned; delivery date set (Day 19)",
          blockMitigation: "If no clear improvements: focus on content quality uplift for lowest-rated stops",
          status: "not_started",
        },
        {
          id: "d19_v2_ship",
          day: 19, phase: "post_launch",
          name: "Ship V2 Improvements",
          description: "Implement and deploy top 5 v2 improvements. Re-run quality gate on changed content. Notify museum partner of improvements.",
          owner: "AI",
          support: ["TL", "FE"],
          priority: "P1_critical",
          estimatedHours: 6,
          prerequisites: ["d15_v2_plan"],
          deliverable: "V2 deployed; improvement summary shared with partner",
          doneCondition: "V2 live in production; quality gate passes; partner notified",
          blockMitigation: "If improvements need more time: ship what's ready; defer rest to v2.1 (week 4)",
          status: "not_started",
        },
      ],
    },
  ];

  return days;
}

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get all tasks for a specific day */
export function getTasksForDay(plan: SprintDay[], day: number): SprintTask[] {
  return plan.filter((d) => d.day === day).flatMap((d) => d.tasks);
}

/** Get all tasks for a specific phase */
export function getTasksForPhase(plan: SprintDay[], phase: SprintPhase): SprintTask[] {
  return plan.flatMap((d) => d.tasks).filter((t) => t.phase === phase);
}

/** Get all tasks for a specific owner */
export function getTasksForOwner(plan: SprintDay[], owner: SprintRole): SprintTask[] {
  return plan.flatMap((d) => d.tasks).filter((t) => t.owner === owner);
}

/** Get all P0 blocker tasks */
export function getBlockerTasks(plan: SprintDay[]): SprintTask[] {
  return plan.flatMap((d) => d.tasks).filter((t) => t.priority === "P0_blocker");
}

/** Calculate total estimated hours for a role */
export function getRoleWorkload(plan: SprintDay[], role: SprintRole): number {
  return plan.flatMap((d) => d.tasks)
    .filter((t) => t.owner === role || t.support.includes(role))
    .reduce((sum, t) => sum + t.estimatedHours, 0);
}

/** Get all end-of-day gates */
export function getGates(plan: SprintDay[]): Array<{ day: number; gate: string }> {
  return plan.map((d) => ({ day: d.day, gate: d.endOfDayGate }));
}

/** Count tasks by status */
export function getSprintProgress(plan: SprintDay[]): Record<TaskStatus, number> {
  const tasks = plan.flatMap((d) => d.tasks);
  const counts: Record<TaskStatus, number> = { not_started: 0, in_progress: 0, blocked: 0, done: 0, skipped: 0 };
  for (const t of tasks) counts[t.status]++;
  return counts;
}
