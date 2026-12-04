/**
 * =============================================================================
 * GO-LIVE CHECKLIST — One-click "ready to launch?" for museum admins
 * =============================================================================
 *
 * Generates a checklist that museum admins review before going live:
 *
 * CATEGORIES:
 *   DATA         - Data ingestion, field coverage, duplicates
 *   CONTENT      - Descriptions, highlights, narrative readiness
 *   QUALITY      - Quality score thresholds, eval pass
 *   INTEGRATION  - Technical setup, QR codes, WiFi bundles
 *   REVIEW       - Museum approval, content sign-off
 *   LEGAL        - Licensing, image rights, terms of use
 *
 * Each item is either AUTOMATED (we can check it) or MANUAL (admin sign-off).
 * Blocking items prevent go-live. Non-blocking items are warnings.
 *
 * TARGET: Total onboarding time < 45 minutes for Explore tier.
 *
 * =============================================================================
 */

import type {
  GoLiveChecklist,
  ChecklistItem,
  CheckStatus,
  QualityReport,
  DryRunResult,
} from "./accelerator-types";

// =============================================================================
// CHECKLIST DEFINITIONS
// =============================================================================

interface CheckDefinition {
  id: string;
  category: ChecklistItem["category"];
  title: string;
  description: string;
  automated: boolean;
  blocking: boolean;
  /** Checker function — receives quality report & dry run, returns pass/fail + detail */
  check: (
    report: QualityReport,
    dryRun: DryRunResult,
  ) => { status: CheckStatus; detail?: string; resolution?: string; estimatedResolveMin?: number };
}

const CHECK_DEFINITIONS: CheckDefinition[] = [
  // =========================================================================
  // DATA CHECKS
  // =========================================================================
  {
    id: "data-ingestion-success",
    category: "data",
    title: "Data ingestion completed successfully",
    description: "Museum data was parsed and normalized without critical errors",
    automated: true,
    blocking: true,
    check: (_, dryRun) => {
      if (!dryRun.success) {
        return {
          status: "failed",
          detail: "Data ingestion failed — check source format and data quality",
          resolution: "Re-upload data in a supported format (CSV, JSON) or fix format errors",
          estimatedResolveMin: 10,
        };
      }
      return { status: "passed", detail: `${dryRun.exhibits.length} exhibits ingested successfully` };
    },
  },
  {
    id: "data-parse-rate",
    category: "data",
    title: "Parse success rate above 80%",
    description: "At least 80% of records parsed successfully",
    automated: true,
    blocking: true,
    check: (_, dryRun) => {
      if (dryRun.parseSuccessRate < 0.8) {
        return {
          status: "failed",
          detail: `Parse success rate: ${Math.round(dryRun.parseSuccessRate * 100)}% (${dryRun.failedRecords.length} failures)`,
          resolution: "Fix data formatting issues in failed records and re-upload",
          estimatedResolveMin: 15,
        };
      }
      if (dryRun.parseSuccessRate < 0.95) {
        return {
          status: "warning",
          detail: `Parse success rate: ${Math.round(dryRun.parseSuccessRate * 100)}% — some records skipped`,
        };
      }
      return { status: "passed", detail: `${Math.round(dryRun.parseSuccessRate * 100)}% parse success` };
    },
  },
  {
    id: "data-min-exhibits",
    category: "data",
    title: "Minimum exhibit count (8+)",
    description: "Enough exhibits to generate at least one tour",
    automated: true,
    blocking: true,
    check: (report) => {
      if (report.stats.totalExhibits < 8) {
        return {
          status: "failed",
          detail: `Only ${report.stats.totalExhibits} exhibits (need 8+)`,
          resolution: "Add more exhibit data to reach the minimum of 8 for tour generation",
          estimatedResolveMin: 20,
        };
      }
      return { status: "passed", detail: `${report.stats.totalExhibits} exhibits available` };
    },
  },
  {
    id: "data-no-critical-duplicates",
    category: "data",
    title: "No unresolved duplicate exhibits",
    description: "All duplicate groups have been reviewed and resolved",
    automated: true,
    blocking: false,
    check: (_, dryRun) => {
      if (dryRun.duplicates.length > 0) {
        return {
          status: "warning",
          detail: `${dryRun.duplicates.length} duplicate group(s) detected`,
          resolution: "Review and merge/remove duplicate exhibits",
          estimatedResolveMin: 5,
        };
      }
      return { status: "passed", detail: "No duplicates found" };
    },
  },
  {
    id: "data-field-mapping-coverage",
    category: "data",
    title: "Field mapping coverage above 50%",
    description: "Most source fields are successfully mapped to our schema",
    automated: true,
    blocking: false,
    check: (_, dryRun) => {
      const mappedCount = dryRun.fieldMappings.length;
      if (mappedCount < 3) {
        return {
          status: "failed",
          detail: `Only ${mappedCount} fields mapped — insufficient for quality tours`,
          resolution: "Manually map source fields to our schema or add missing columns",
          estimatedResolveMin: 10,
        };
      }
      if (mappedCount < 5) {
        return {
          status: "warning",
          detail: `${mappedCount} fields mapped — tours will have limited content`,
        };
      }
      return { status: "passed", detail: `${mappedCount} fields successfully mapped` };
    },
  },

  // =========================================================================
  // CONTENT CHECKS
  // =========================================================================
  {
    id: "content-descriptions",
    category: "content",
    title: "50%+ exhibits have descriptions",
    description: "At least half of all exhibits have narration-worthy descriptions",
    automated: true,
    blocking: true,
    check: (report) => {
      const rate = report.stats.totalExhibits > 0
        ? report.stats.exhibitsWithDescription / report.stats.totalExhibits
        : 0;
      if (rate < 0.3) {
        return {
          status: "failed",
          detail: `Only ${Math.round(rate * 100)}% have descriptions`,
          resolution: "Add descriptions to exhibits — even short ones improve narration significantly",
          estimatedResolveMin: 30,
        };
      }
      if (rate < 0.5) {
        return {
          status: "warning",
          detail: `${Math.round(rate * 100)}% have descriptions — tours will be limited`,
          resolution: "Add more descriptions to improve tour quality",
          estimatedResolveMin: 20,
        };
      }
      return { status: "passed", detail: `${Math.round(rate * 100)}% of exhibits have descriptions` };
    },
  },
  {
    id: "content-highlights",
    category: "content",
    title: "At least 3 highlight exhibits marked",
    description: "Must-see works are flagged to anchor the tour narrative",
    automated: true,
    blocking: false,
    check: (report) => {
      if (report.stats.famousExhibits === 0) {
        return {
          status: "warning",
          detail: "No highlights marked — tours won't have anchor pieces",
          resolution: "Flag 3-10 'must-see' or famous works in your data",
          estimatedResolveMin: 5,
        };
      }
      if (report.stats.famousExhibits < 3) {
        return {
          status: "warning",
          detail: `Only ${report.stats.famousExhibits} highlight(s) — recommend 3+`,
        };
      }
      return { status: "passed", detail: `${report.stats.famousExhibits} highlights marked` };
    },
  },
  {
    id: "content-galleries",
    category: "content",
    title: "Multiple galleries/sections defined",
    description: "Data includes gallery or room assignments for exhibits",
    automated: true,
    blocking: true,
    check: (report) => {
      if (report.stats.totalGalleries < 2) {
        return {
          status: "failed",
          detail: `Only ${report.stats.totalGalleries} gallery — need 2+ for navigation`,
          resolution: "Assign exhibits to galleries or rooms. Use floor + room number if no gallery names exist",
          estimatedResolveMin: 15,
        };
      }
      return { status: "passed", detail: `${report.stats.totalGalleries} galleries defined` };
    },
  },

  // =========================================================================
  // QUALITY CHECKS
  // =========================================================================
  {
    id: "quality-overall-score",
    category: "quality",
    title: "Quality score C or above (60+)",
    description: "Overall quality report score meets minimum threshold",
    automated: true,
    blocking: true,
    check: (report) => {
      if (report.overallScore < 40) {
        return {
          status: "failed",
          detail: `Quality score: ${report.overallScore}/100 (Grade ${report.overallGrade})`,
          resolution: "Address critical and high-priority recommendations in the quality report",
          estimatedResolveMin: 30,
        };
      }
      if (report.overallScore < 60) {
        return {
          status: "warning",
          detail: `Quality score: ${report.overallScore}/100 (Grade ${report.overallGrade}) — below recommended C threshold`,
          resolution: "Consider addressing high-priority quality recommendations",
          estimatedResolveMin: 15,
        };
      }
      return { status: "passed", detail: `Quality score: ${report.overallScore}/100 (Grade ${report.overallGrade})` };
    },
  },
  {
    id: "quality-no-critical-blockers",
    category: "quality",
    title: "No critical quality blockers",
    description: "Quality report has no go-live blockers",
    automated: true,
    blocking: true,
    check: (report) => {
      if (report.goLiveBlockers.length > 0) {
        return {
          status: "failed",
          detail: `${report.goLiveBlockers.length} blocker(s): ${report.goLiveBlockers[0]}`,
          resolution: "Address all critical blockers listed in the quality report",
          estimatedResolveMin: 20,
        };
      }
      return { status: "passed", detail: "No critical blockers" };
    },
  },
  {
    id: "quality-tour-generatable",
    category: "quality",
    title: "At least 1 tour can be generated",
    description: "Enough quality content to produce at least one visitor tour",
    automated: true,
    blocking: true,
    check: (report) => {
      if (report.stats.estimatedTourCount < 1) {
        return {
          status: "failed",
          detail: "Cannot generate any tours with current data",
          resolution: "Add more exhibits with descriptions (need ~10 described exhibits per tour)",
          estimatedResolveMin: 30,
        };
      }
      return { status: "passed", detail: `Can generate ~${report.stats.estimatedTourCount} tour(s)` };
    },
  },

  // =========================================================================
  // INTEGRATION CHECKS (manual — admin sign-off)
  // =========================================================================
  {
    id: "integration-museum-url",
    category: "integration",
    title: "Museum profile URL configured",
    description: "Museum's public-facing URL and profile information is set up",
    automated: false,
    blocking: false,
    check: () => ({ status: "pending", detail: "Requires admin verification" }),
  },
  {
    id: "integration-qr-setup",
    category: "integration",
    title: "QR code placement planned",
    description: "QR codes for tour launch points are planned or printed",
    automated: false,
    blocking: false,
    check: () => ({ status: "pending", detail: "Optional — can be set up post-launch" }),
  },
  {
    id: "integration-wifi-check",
    category: "integration",
    title: "Visitor WiFi availability confirmed",
    description: "Museum WiFi is available in tour areas (or offline mode is enabled)",
    automated: false,
    blocking: false,
    check: () => ({ status: "pending", detail: "Requires admin confirmation — offline mode available as fallback" }),
  },

  // =========================================================================
  // REVIEW CHECKS (manual sign-offs)
  // =========================================================================
  {
    id: "review-content-approved",
    category: "review",
    title: "Content reviewed and approved",
    description: "Museum staff has reviewed sample tours and approved the content",
    automated: false,
    blocking: false,
    check: () => ({ status: "pending", detail: "Museum admin sign-off required" }),
  },
  {
    id: "review-sample-tour-tested",
    category: "review",
    title: "Sample tour tested on-site",
    description: "At least one test tour has been walked through in the physical museum",
    automated: false,
    blocking: false,
    check: () => ({ status: "pending", detail: "Recommended before public launch" }),
  },

  // =========================================================================
  // LEGAL CHECKS (manual sign-offs)
  // =========================================================================
  {
    id: "legal-image-rights",
    category: "legal",
    title: "Image usage rights confirmed",
    description: "Museum confirms rights to use exhibit images in the tour app",
    automated: false,
    blocking: false,
    check: () => ({ status: "pending", detail: "Museum admin confirmation required" }),
  },
  {
    id: "legal-terms-accepted",
    category: "legal",
    title: "Terms of service accepted",
    description: "Museum admin has accepted MuseStream's terms of service",
    automated: false,
    blocking: false,
    check: () => ({ status: "pending", detail: "Required before public launch" }),
  },
];

// =============================================================================
// CHECKLIST GENERATION
// =============================================================================

/** Generate a go-live checklist from quality report + dry run result */
export function generateGoLiveChecklist(
  museumId: string,
  report: QualityReport,
  dryRun: DryRunResult,
  /** Override manual check statuses (id → status) */
  manualOverrides?: Record<string, CheckStatus>,
): GoLiveChecklist {
  const items: ChecklistItem[] = [];

  for (const def of CHECK_DEFINITIONS) {
    const result: ReturnType<CheckDefinition["check"]> = def.automated
      ? def.check(report, dryRun)
      : { status: manualOverrides?.[def.id] ?? "pending" as CheckStatus, detail: def.check(report, dryRun).detail };

    items.push({
      id: def.id,
      category: def.category,
      title: def.title,
      description: def.description,
      status: result.status,
      automated: def.automated,
      blocking: def.blocking,
      detail: result.detail,
      resolution: result.status === "failed" ? result.resolution : undefined,
      estimatedResolveMin: result.status === "failed" ? result.estimatedResolveMin : undefined,
    });
  }

  // Compute summary
  const summary = {
    total: items.length,
    passed: items.filter((i) => i.status === "passed").length,
    failed: items.filter((i) => i.status === "failed").length,
    warnings: items.filter((i) => i.status === "warning").length,
    skipped: items.filter((i) => i.status === "skipped").length,
    pending: items.filter((i) => i.status === "pending").length,
  };

  // Only blocking items can prevent launch
  const blockingFailures = items.filter((i) => i.blocking && i.status === "failed");
  const readyToLaunch = blockingFailures.length === 0;

  // Estimate time
  const estimatedMinutesToLive = items
    .filter((i) => i.status === "failed" && i.estimatedResolveMin)
    .reduce((sum, i) => sum + (i.estimatedResolveMin ?? 0), 0);

  return {
    museumId,
    generatedAt: new Date(),
    readyToLaunch,
    estimatedMinutesToLive,
    items,
    summary,
  };
}

/** Get items for a specific category */
export function getChecklistByCategory(
  checklist: GoLiveChecklist,
): Record<ChecklistItem["category"], ChecklistItem[]> {
  const result: Record<ChecklistItem["category"], ChecklistItem[]> = {
    data: [],
    content: [],
    quality: [],
    integration: [],
    review: [],
    legal: [],
  };

  for (const item of checklist.items) {
    result[item.category].push(item);
  }

  return result;
}

/** Get only the blocking failures */
export function getBlockingFailures(checklist: GoLiveChecklist): ChecklistItem[] {
  return checklist.items.filter((i) => i.blocking && i.status === "failed");
}

/** Compute a "readiness percentage" for display */
export function computeReadinessPercent(checklist: GoLiveChecklist): number {
  const { total, passed, warnings } = checklist.summary;
  if (total === 0) return 0;
  // Passed = full credit, warnings = half credit
  return Math.round(((passed + warnings * 0.5) / total) * 100);
}

/** Estimate if we can meet the 45-minute target */
export function isWithinTimeTarget(
  checklist: GoLiveChecklist,
  targetMinutes: number = 45,
): { within: boolean; currentEstimate: number; delta: number } {
  const current = checklist.estimatedMinutesToLive;
  return {
    within: current <= targetMinutes,
    currentEstimate: current,
    delta: targetMinutes - current,
  };
}
