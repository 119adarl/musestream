/**
 * =============================================================================
 * LAUNCH REPORT — Template, post-launch feedback, v2 improvements
 * =============================================================================
 *
 * Two primary deliverables:
 *   1. LAUNCH REPORT          — 72h post-launch performance snapshot
 *   2. V2 IMPROVEMENT PLAN    — Prioritized fixes for first week
 *
 * Report is shared with:
 *   - Internal team (full detail)
 *   - Museum partner (partner-safe summary)
 *   - Executive leadership (KPI summary)
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type MetricTrend = "up" | "down" | "flat" | "insufficient_data";
export type V2Priority = "P0_hotfix" | "P1_this_week" | "P2_next_sprint" | "P3_backlog";
export type FeedbackSource = "in_app_rating" | "app_store_review" | "curator_feedback" | "on_site_observation" | "analytics_insight" | "support_ticket" | "partner_report";

export interface LaunchReport {
  museumId: string;
  museumName: string;
  launchDate: string;
  reportDate: string;
  reportPeriodHours: number;
  sprintDuration: { startDate: string; endDate: string; totalDays: number };

  /** High-level summary for executives */
  executiveSummary: ExecutiveSummary;

  /** Visitor engagement metrics */
  visitorMetrics: VisitorMetrics;

  /** Tour quality metrics */
  qualityMetrics: QualityMetrics;

  /** Technical performance */
  technicalMetrics: TechnicalMetrics;

  /** Conversion & revenue */
  conversionMetrics: ConversionMetrics;

  /** Partner dashboard activity */
  partnerMetrics: PartnerMetrics;

  /** Collected feedback */
  feedback: FeedbackItem[];

  /** Issues discovered post-launch */
  issues: PostLaunchIssue[];

  /** V2 improvement plan */
  v2Plan: V2Improvement[];

  /** Lessons learned for next museum */
  lessonsLearned: LessonLearned[];
}

export interface ExecutiveSummary {
  /** One-line verdict */
  verdict: "strong_launch" | "solid_launch" | "soft_launch" | "troubled_launch";
  /** 2-3 sentence summary */
  summary: string;
  /** Top 3 wins */
  topWins: string[];
  /** Top 3 concerns */
  topConcerns: string[];
  /** Recommendation for next action */
  recommendation: string;
}

export interface VisitorMetrics {
  totalTourStarts: number;
  totalTourCompletions: number;
  completionRate: number;
  completionTrend: MetricTrend;
  uniqueVisitors: number;
  toursPerVisitor: number;
  /** Breakdown by mode */
  modeBreakdown: Array<{ mode: string; starts: number; completions: number; completionRate: number }>;
  /** Average stops visited before exit */
  avgStopsBeforeExit: number;
  /** Average tour duration in minutes */
  avgTourDurationMinutes: number;
  /** Return visitor rate (visitors who start > 1 tour) */
  returnRate: number;
}

export interface QualityMetrics {
  avgUserRating: number;
  ratingCount: number;
  ratingDistribution: Record<1 | 2 | 3 | 4 | 5, number>;
  /** Quality gate pass rate for dynamically generated tours */
  qualityGatePassRate: number;
  /** Average factuality score */
  avgFactualityScore: number;
  /** Reported inaccuracies */
  reportedInaccuracies: number;
  /** TTS audio quality issues reported */
  audioIssuesReported: number;
}

export interface TechnicalMetrics {
  /** P50/P95 latency for /api/tour/generate */
  tourGenerateLatencyP50Ms: number;
  tourGenerateLatencyP95Ms: number;
  /** P50/P95 latency for /api/voice/tts */
  ttsLatencyP50Ms: number;
  ttsLatencyP95Ms: number;
  /** Error rate (5xx) */
  errorRate: number;
  /** Uptime during report period */
  uptimePercent: number;
  /** Offline fallback activations */
  offlineFallbackCount: number;
  /** QR scan success rate */
  qrScanSuccessRate: number;
  /** Time from scan to first audio (P50) */
  scanToAudioP50Seconds: number;
}

export interface ConversionMetrics {
  /** Free→paid conversion rate */
  freeToPaidRate: number;
  /** Revenue generated */
  revenue: number;
  /** Average revenue per user */
  arpu: number;
  /** Paywall impression → checkout started */
  paywallToCheckoutRate: number;
  /** Checkout started → completed */
  checkoutCompletionRate: number;
  /** Checkout abandonment reasons (if tracked) */
  abandonmentReasons: Array<{ reason: string; count: number }>;
}

export interface PartnerMetrics {
  /** Museum admin dashboard logins */
  partnerDashboardLogins: number;
  /** Partner viewed which reports */
  reportsViewed: string[];
  /** Partner satisfaction (if surveyed) */
  partnerSatisfaction: number | null;
  /** Outstanding partner requests */
  outstandingPartnerRequests: string[];
}

export interface FeedbackItem {
  id: string;
  source: FeedbackSource;
  date: string;
  content: string;
  sentiment: "positive" | "neutral" | "negative";
  /** Which aspect of the experience */
  category: "content_quality" | "audio_quality" | "wayfinding" | "ux" | "pricing" | "technical" | "general";
  /** Actionable for v2? */
  actionable: boolean;
  /** Linked v2 improvement (if actionable) */
  linkedV2Id?: string;
}

export interface PostLaunchIssue {
  id: string;
  severity: "P0_critical" | "P1_high" | "P2_medium" | "P3_low";
  title: string;
  description: string;
  /** How it was discovered */
  discoveredVia: string;
  /** Status */
  status: "open" | "investigating" | "fix_deployed" | "resolved" | "wont_fix";
  /** Resolution (if resolved) */
  resolution?: string;
  /** Impact on visitors */
  visitorImpact: string;
}

export interface V2Improvement {
  id: string;
  priority: V2Priority;
  title: string;
  description: string;
  /** Why this improvement */
  rationale: string;
  /** Source of this improvement idea */
  source: FeedbackSource | "team_observation";
  /** Estimated effort */
  effortHours: number;
  owner: string;
  /** Target delivery date */
  targetDate: string;
  /** Expected impact */
  expectedImpact: string;
  status: "planned" | "in_progress" | "shipped" | "deferred";
}

export interface LessonLearned {
  id: string;
  category: "process" | "technical" | "partner" | "quality" | "timeline";
  title: string;
  description: string;
  /** What we'd do differently */
  recommendation: string;
  /** Severity of lesson (how much did this cost us) */
  severity: "minor" | "moderate" | "significant";
}

// =============================================================================
// LAUNCH REPORT TEMPLATE — Pre-filled structure for easy completion
// =============================================================================

export function createLaunchReportTemplate(
  museumId: string,
  museumName: string,
  launchDate: string,
  sprintStart: string,
): LaunchReport {
  return {
    museumId,
    museumName,
    launchDate,
    reportDate: "",
    reportPeriodHours: 72,
    sprintDuration: { startDate: sprintStart, endDate: launchDate, totalDays: 14 },

    executiveSummary: {
      verdict: "solid_launch",
      summary: `${museumName} launched on ${launchDate} after a 14-day sprint. This section summarizes the first 72 hours of live operation.`,
      topWins: [
        "[Fill in: e.g., 'High completion rate of 68% on standard tour']",
        "[Fill in: e.g., 'Zero P0 technical issues in first 72h']",
        "[Fill in: e.g., 'Curator praised scholarly tour accuracy']",
      ],
      topConcerns: [
        "[Fill in: e.g., 'Low family mode adoption — only 12% of tours']",
        "[Fill in: e.g., 'WiFi dead zone in gallery 3B causes audio buffering']",
        "[Fill in: e.g., 'Conversion rate below target (2.1% vs 4% target)']",
      ],
      recommendation: "[Fill in: e.g., 'Proceed to v2 improvements; focus on family mode and connectivity']",
    },

    visitorMetrics: {
      totalTourStarts: 0,
      totalTourCompletions: 0,
      completionRate: 0,
      completionTrend: "insufficient_data",
      uniqueVisitors: 0,
      toursPerVisitor: 0,
      modeBreakdown: [
        { mode: "solo_standard", starts: 0, completions: 0, completionRate: 0 },
        { mode: "solo_quick", starts: 0, completions: 0, completionRate: 0 },
        { mode: "solo_deep_dive", starts: 0, completions: 0, completionRate: 0 },
        { mode: "family", starts: 0, completions: 0, completionRate: 0 },
        { mode: "scholarly", starts: 0, completions: 0, completionRate: 0 },
      ],
      avgStopsBeforeExit: 0,
      avgTourDurationMinutes: 0,
      returnRate: 0,
    },

    qualityMetrics: {
      avgUserRating: 0,
      ratingCount: 0,
      ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      qualityGatePassRate: 0,
      avgFactualityScore: 0,
      reportedInaccuracies: 0,
      audioIssuesReported: 0,
    },

    technicalMetrics: {
      tourGenerateLatencyP50Ms: 0,
      tourGenerateLatencyP95Ms: 0,
      ttsLatencyP50Ms: 0,
      ttsLatencyP95Ms: 0,
      errorRate: 0,
      uptimePercent: 100,
      offlineFallbackCount: 0,
      qrScanSuccessRate: 0,
      scanToAudioP50Seconds: 0,
    },

    conversionMetrics: {
      freeToPaidRate: 0,
      paywallToCheckoutRate: 0,
      checkoutCompletionRate: 0,
      revenue: 0,
      arpu: 0,
      abandonmentReasons: [],
    },

    partnerMetrics: {
      partnerDashboardLogins: 0,
      reportsViewed: [],
      partnerSatisfaction: null,
      outstandingPartnerRequests: [],
    },

    feedback: [],
    issues: [],
    v2Plan: [],
    lessonsLearned: [],
  };
}

// =============================================================================
// V2 IMPROVEMENT TEMPLATE — Common improvements from past launches
// =============================================================================

export const COMMON_V2_IMPROVEMENTS: Array<Omit<V2Improvement, "id" | "targetDate" | "status">> = [
  {
    priority: "P0_hotfix",
    title: "Fix factual inaccuracies reported by visitors",
    description: "Address any factual errors flagged by visitors or museum staff in the first 72 hours",
    rationale: "Factual errors erode trust with both visitors and museum partners",
    source: "in_app_rating",
    effortHours: 4,
    owner: "AI",
    expectedImpact: "Zero outstanding factual errors; improved user ratings",
  },
  {
    priority: "P0_hotfix",
    title: "Fix broken/relocated artwork stops",
    description: "Remove or update stops where artwork has been moved, loaned, or removed since data ingestion",
    rationale: "Directing visitors to empty walls is the worst possible experience",
    source: "on_site_observation",
    effortHours: 2,
    owner: "TL",
    expectedImpact: "100% of stops point to present artworks",
  },
  {
    priority: "P1_this_week",
    title: "Improve TTS pronunciation for proper nouns",
    description: "Fix remaining pronunciation issues for artist names, artwork titles, and art-historical terms",
    rationale: "Mispronunciation signals lack of expertise and credibility",
    source: "curator_feedback",
    effortHours: 3,
    owner: "AI",
    expectedImpact: "Professional pronunciation for all key terms",
  },
  {
    priority: "P1_this_week",
    title: "Optimize offline pre-cache for museum dead zones",
    description: "Ensure all audio is pre-cached before visitor reaches WiFi dead zones",
    rationale: "Audio interruption breaks immersion and causes frustration",
    source: "on_site_observation",
    effortHours: 4,
    owner: "FE",
    expectedImpact: "Zero audio interruptions in known dead zones",
  },
  {
    priority: "P1_this_week",
    title: "Enhance family mode engagement hooks",
    description: "Add more 'Can you find...' and interactive questions to family tour narration",
    rationale: "Family mode needs to actively engage children to justify premium pricing",
    source: "analytics_insight",
    effortHours: 6,
    owner: "AI",
    expectedImpact: "Family tour completion rate +15%",
  },
  {
    priority: "P2_next_sprint",
    title: "Add most-popular stop highlights",
    description: "Surface 'Visitor Favorites' based on listening analytics",
    rationale: "Social proof helps undecided visitors choose a tour mode",
    source: "analytics_insight",
    effortHours: 4,
    owner: "FE",
    expectedImpact: "Tour start rate +5%",
  },
  {
    priority: "P2_next_sprint",
    title: "Improve wayfinding between distant galleries",
    description: "Add intermediate wayfinding cues for stops that require crossing floors or wings",
    rationale: "Visitors get lost during long transitions between distant stops",
    source: "on_site_observation",
    effortHours: 8,
    owner: "AI",
    expectedImpact: "Wayfinding accuracy +10%; completion rate +5%",
  },
  {
    priority: "P3_backlog",
    title: "Add seasonal/exhibition-specific tour variant",
    description: "Generate special tour focused on current temporary exhibition (if applicable)",
    rationale: "Temporary exhibitions drive repeat visits; aligns with museum marketing",
    source: "partner_report",
    effortHours: 12,
    owner: "AI",
    expectedImpact: "Repeat visitor rate +10%; partner satisfaction +20%",
  },
];

// =============================================================================
// LESSONS LEARNED TEMPLATE — Common patterns from past launches
// =============================================================================

export const COMMON_LESSONS: LessonLearned[] = [
  {
    id: "ll_gallery_changes",
    category: "technical",
    title: "Gallery layouts change without notice",
    description: "Museums rotate objects, loan artworks, and reorganize galleries frequently without notifying digital partners.",
    recommendation: "Build automated artwork-presence verification (image comparison) or weekly data refresh pipeline. Always verify on-site within 48h of launch.",
    severity: "significant",
  },
  {
    id: "ll_curator_time",
    category: "partner",
    title: "Curator review takes longer than expected",
    description: "Museum curators are busy and may not review content within 24h as planned.",
    recommendation: "Send curator package 3 days early; provide prioritized review (highlight only flagged items). Schedule review as calendar event, not just email.",
    severity: "moderate",
  },
  {
    id: "ll_pronunciation",
    category: "quality",
    title: "Proper noun pronunciation needs a database",
    description: "Every museum has unique artist names, artwork titles, and art terms that TTS engines mispronounce.",
    recommendation: "Build a pronunciation dictionary per museum; pre-populate with common art-historical terms; let curators contribute pronunciation guides.",
    severity: "moderate",
  },
  {
    id: "ll_wifi_dead_zones",
    category: "technical",
    title: "Museum WiFi is unreliable",
    description: "Most museums have inconsistent WiFi with dead zones in basement galleries, renovated wings, and outdoor sculptures.",
    recommendation: "Map connectivity on first site visit. Pre-cache aggressively at entrance. Design for offline-first, online-enhanced.",
    severity: "significant",
  },
  {
    id: "ll_floor_plan_accuracy",
    category: "process",
    title: "Official floor plans may be outdated",
    description: "Museum-provided floor plans may not reflect recent renovations, temporary closures, or gallery reconfigurations.",
    recommendation: "Always validate floor plan against reality during on-site visit. Photo-document every gallery for future reference.",
    severity: "minor",
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Calculate launch health score (0-100) */
export function calculateLaunchHealth(report: LaunchReport): number {
  let score = 0;
  const weights = { visitor: 25, quality: 25, technical: 25, conversion: 25 };

  // Visitor health (25 pts)
  if (report.visitorMetrics.completionRate >= 0.6) score += weights.visitor;
  else if (report.visitorMetrics.completionRate >= 0.4) score += weights.visitor * 0.7;
  else if (report.visitorMetrics.completionRate >= 0.2) score += weights.visitor * 0.4;

  // Quality health (25 pts)
  if (report.qualityMetrics.avgUserRating >= 4.0) score += weights.quality;
  else if (report.qualityMetrics.avgUserRating >= 3.5) score += weights.quality * 0.7;
  else if (report.qualityMetrics.avgUserRating >= 3.0) score += weights.quality * 0.4;

  // Technical health (25 pts)
  if (report.technicalMetrics.errorRate <= 0.01) score += weights.technical;
  else if (report.technicalMetrics.errorRate <= 0.05) score += weights.technical * 0.7;
  else if (report.technicalMetrics.errorRate <= 0.1) score += weights.technical * 0.4;

  // Conversion health (25 pts)
  if (report.conversionMetrics.freeToPaidRate >= 0.05) score += weights.conversion;
  else if (report.conversionMetrics.freeToPaidRate >= 0.03) score += weights.conversion * 0.7;
  else if (report.conversionMetrics.freeToPaidRate >= 0.01) score += weights.conversion * 0.4;

  return Math.round(score);
}

/** Get verdict based on health score */
export function getVerdict(healthScore: number): LaunchReport["executiveSummary"]["verdict"] {
  if (healthScore >= 80) return "strong_launch";
  if (healthScore >= 60) return "solid_launch";
  if (healthScore >= 40) return "soft_launch";
  return "troubled_launch";
}

/** Count feedback by sentiment */
export function feedbackSentimentBreakdown(feedback: FeedbackItem[]): Record<FeedbackItem["sentiment"], number> {
  const counts: Record<FeedbackItem["sentiment"], number> = { positive: 0, neutral: 0, negative: 0 };
  for (const f of feedback) counts[f.sentiment]++;
  return counts;
}

/** Get actionable feedback linked to v2 improvements */
export function getActionableFeedback(feedback: FeedbackItem[]): FeedbackItem[] {
  return feedback.filter((f) => f.actionable);
}

/** Get open issues by severity */
export function getOpenIssues(issues: PostLaunchIssue[]): PostLaunchIssue[] {
  return issues.filter((i) => i.status === "open" || i.status === "investigating");
}

/** Get v2 improvements by priority */
export function getV2ByPriority(plan: V2Improvement[], priority: V2Priority): V2Improvement[] {
  return plan.filter((i) => i.priority === priority);
}

/** Total v2 effort in hours */
export function totalV2Effort(plan: V2Improvement[]): number {
  return plan.reduce((sum, i) => sum + i.effortHours, 0);
}
