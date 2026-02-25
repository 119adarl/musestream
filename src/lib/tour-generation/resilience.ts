/**
 * =============================================================================
 * TOUR GENERATION RESILIENCE — Automatic Recovery from Pipeline Failures
 * =============================================================================
 *
 * Wraps each failure exit-point in the tour generation pipeline with a recovery
 * strategy so the visitor ALWAYS receives *something* playable. The only
 * irrecoverable failure is when the museum cannot be identified at all.
 *
 * Recovery chain per failure code:
 *
 *   MUSEUM_NOT_COVERED
 *     → Try the universal museum provider (Wikipedia + scraper + API probe)
 *     → If any data found → continue normal pipeline
 *     → Else → generate template tour labeled "basic"
 *
 *   MUSEUM_DATA_UNAVAILABLE
 *     → Use stale cached data with staleness warning
 *     → Else → template tour
 *
 *   SNAPSHOT_INSUFFICIENT
 *     → Lower minimum to 5 and supplement with template stops
 *     → Else → template tour
 *
 *   DATA_INSUFFICIENT
 *     → Try universal provider
 *     → Else → template tour
 *
 *   QUALITY_GATE_FAILED (soft)
 *     → Serve degraded tour with quality labels
 *
 *   QUALITY_GATE_FAILED (hard)
 *     → Retry with relaxed thresholds
 *     → Else → serve with double labels
 *
 * Every recovery attempt is logged with structured JSON for observability.
 *
 * =============================================================================
 */

import type { VisitPlan } from "@/types/tour";
import {
  generateTemplateTour,
  detectMuseumType,
  type TemplateTourOptions,
} from "./template-tour";

// ─────────────────────────────────────────────────────────────────────────────
// TOUR QUALITY TIER
// ─────────────────────────────────────────────────────────────────────────────

export type TourQualityTier = "premium" | "standard" | "basic" | "degraded";

export interface TourQualityInfo {
  tier: TourQualityTier;
  label: string;
  description: string;
  recoveryPath?: RecoveryLogEntry[];
}

// ─────────────────────────────────────────────────────────────────────────────
// RECOVERY LOG
// ─────────────────────────────────────────────────────────────────────────────

export interface RecoveryLogEntry {
  failureCode: string;
  strategy: string;
  attempted: boolean;
  succeeded: boolean;
  durationMs: number;
  detail: string;
}

export class RecoveryLogger {
  readonly entries: RecoveryLogEntry[] = [];

  log(entry: RecoveryLogEntry): void {
    this.entries.push(entry);
    const status = entry.succeeded ? "RECOVERED" : "FAILED";
    console.log(
      `[Resilience] ${status} | code=${entry.failureCode} ` +
        `strategy="${entry.strategy}" (${entry.durationMs}ms) — ${entry.detail}`,
    );
  }

  logAttempt(
    failureCode: string,
    strategy: string,
    fn: () => RecoveryLogEntry["detail"],
    succeeded: boolean,
    startMs: number,
  ): void {
    this.log({
      failureCode,
      strategy,
      attempted: true,
      succeeded,
      durationMs: Date.now() - startMs,
      detail: fn(),
    });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// QUALITY TIER RESOLUTION
// ─────────────────────────────────────────────────────────────────────────────

const TIER_LABELS: Record<TourQualityTier, { label: string; description: string }> = {
  premium: {
    label: "Museum-Verified Tour",
    description:
      "This tour is built from verified museum data including live API feeds and curated gallery layouts.",
  },
  standard: {
    label: "Standard Tour",
    description:
      "This tour combines verified museum data with general knowledge. Most details are accurate, but some may be approximate.",
  },
  basic: {
    label: "General Tour",
    description:
      "This tour is based on general knowledge about this museum, not museum-verified data. " +
      "Some details may not be perfectly accurate. We'll guide you through the experience as best we can.",
  },
  degraded: {
    label: "Tour (Reduced Quality)",
    description:
      "This tour didn't pass all of our quality checks. We're serving it with labels so you know " +
      "which parts may be less polished. The core experience is still intact.",
  },
};

/**
 * Determine the quality tier for a tour based on its data sources and flags.
 */
export function resolveTourQuality(opts: {
  isTemplateTour?: boolean;
  isDegraded?: boolean;
  hasStaticMuseum?: boolean;
  hasSyncedData?: boolean;
  hasDbData?: boolean;
  recoveryUsed?: boolean;
}): TourQualityInfo {
  if (opts.isDegraded) {
    return { tier: "degraded", ...TIER_LABELS.degraded };
  }
  if (opts.isTemplateTour) {
    return { tier: "basic", ...TIER_LABELS.basic };
  }
  if (opts.hasStaticMuseum && (opts.hasSyncedData || opts.hasDbData)) {
    return { tier: "premium", ...TIER_LABELS.premium };
  }
  if (opts.hasStaticMuseum || opts.hasSyncedData || opts.hasDbData) {
    return opts.recoveryUsed
      ? { tier: "standard", ...TIER_LABELS.standard }
      : { tier: "premium", ...TIER_LABELS.premium };
  }
  return { tier: "basic", ...TIER_LABELS.basic };
}

export function getTierLabel(tier: TourQualityTier): string {
  return TIER_LABELS[tier].label;
}

export function getTierDescription(tier: TourQualityTier): string {
  return TIER_LABELS[tier].description;
}

// ─────────────────────────────────────────────────────────────────────────────
// RECOVERY: MUSEUM_NOT_COVERED
// ─────────────────────────────────────────────────────────────────────────────

export interface MuseumStub {
  id: string;
  name: string;
  city: string;
  website?: string;
  address?: string;
}

/**
 * When a museum isn't in the static/synced catalog, try the universal
 * provider first. If that finds data, the caller can retry the normal
 * pipeline. If not, fall back to a template tour.
 */
export async function recoverMuseumNotCovered(
  museum: MuseumStub,
  logger: RecoveryLogger,
): Promise<{ recovered: true; plan: VisitPlan; tier: TourQualityTier } | { recovered: false }> {
  const code = "TOUR_GEN.MUSEUM_NOT_COVERED";

  // Strategy 1: Universal provider discovery
  const t0 = Date.now();
  try {
    const { discoverMuseum } = await import("@/lib/providers/universal-museum-provider");
    const data = await discoverMuseum(
      museum.id,
      museum.name,
      museum.city,
      museum.address,
      museum.website,
    );

    const artworkCount = data.sections.reduce(
      (acc, s) => acc + (s.artworks?.length ?? 0),
      0,
    );

    if (artworkCount >= 3 || data.sections.length >= 2) {
      logger.logAttempt(
        code,
        "universal-provider",
        () =>
          `Universal provider found ${artworkCount} artworks, ${data.sections.length} sections for "${museum.name}"`,
        true,
        t0,
      );
      // Caller should retry the normal pipeline with the newly-discovered data.
      // For now, generate a template enriched with discovered section names.
      const sectionNames = data.sections.map((s) => s.name).filter(Boolean);
      const plan = generateTemplateTour({
        museumId: museum.id,
        museumName: museum.name,
        city: museum.city,
        description: data.description,
        sectionNames: sectionNames.length > 0 ? sectionNames : undefined,
      });
      return { recovered: true, plan, tier: "basic" };
    }

    logger.logAttempt(
      code,
      "universal-provider",
      () => `Universal provider found only ${artworkCount} artworks — insufficient`,
      false,
      t0,
    );
  } catch (err) {
    logger.logAttempt(
      code,
      "universal-provider",
      () => `Universal provider failed: ${err instanceof Error ? err.message : String(err)}`,
      false,
      t0,
    );
  }

  // Strategy 2: Template tour (always succeeds)
  const t1 = Date.now();
  try {
    const plan = generateTemplateTour({
      museumId: museum.id,
      museumName: museum.name,
      city: museum.city,
    });
    logger.logAttempt(
      code,
      "template-tour",
      () => `Template tour generated for "${museum.name}" (${plan.stops.length} stops)`,
      true,
      t1,
    );
    return { recovered: true, plan, tier: "basic" };
  } catch (err) {
    logger.logAttempt(
      code,
      "template-tour",
      () => `Template tour generation failed: ${err instanceof Error ? err.message : String(err)}`,
      false,
      t1,
    );
  }

  return { recovered: false };
}

// ─────────────────────────────────────────────────────────────────────────────
// RECOVERY: MUSEUM_DATA_UNAVAILABLE
// ─────────────────────────────────────────────────────────────────────────────

export interface StaleCacheProbe {
  museumId: string;
  museumName: string;
  city: string;
  /** Attempt to read stale cached museum data from DB */
  getStaleCachedData?: () => Promise<{
    sectionNames: string[];
    description?: string;
    stalenessMs: number;
  } | null>;
}

export async function recoverMuseumDataUnavailable(
  probe: StaleCacheProbe,
  logger: RecoveryLogger,
): Promise<{ recovered: true; plan: VisitPlan; tier: TourQualityTier; staleness?: number } | { recovered: false }> {
  const code = "TOUR_GEN.MUSEUM_DATA_UNAVAILABLE";

  // Strategy 1: Use stale cached data
  if (probe.getStaleCachedData) {
    const t0 = Date.now();
    try {
      const cached = await probe.getStaleCachedData();
      if (cached && cached.sectionNames.length > 0) {
        const plan = generateTemplateTour({
          museumId: probe.museumId,
          museumName: probe.museumName,
          city: probe.city,
          description: cached.description,
          sectionNames: cached.sectionNames,
        });
        logger.logAttempt(
          code,
          "stale-cache",
          () =>
            `Used stale cached data (${Math.round(cached.stalenessMs / 3600_000)}h old) ` +
            `with ${cached.sectionNames.length} sections`,
          true,
          t0,
        );
        return { recovered: true, plan, tier: "basic", staleness: cached.stalenessMs };
      }
      logger.logAttempt(code, "stale-cache", () => "No usable stale cache found", false, t0);
    } catch (err) {
      logger.logAttempt(
        code,
        "stale-cache",
        () => `Stale cache read failed: ${err instanceof Error ? err.message : String(err)}`,
        false,
        t0,
      );
    }
  }

  // Strategy 2: Template tour
  const t1 = Date.now();
  try {
    const plan = generateTemplateTour({
      museumId: probe.museumId,
      museumName: probe.museumName,
      city: probe.city,
    });
    logger.logAttempt(
      code,
      "template-tour",
      () => `Template tour for "${probe.museumName}" (${plan.stops.length} stops)`,
      true,
      t1,
    );
    return { recovered: true, plan, tier: "basic" };
  } catch (err) {
    logger.logAttempt(
      code,
      "template-tour",
      () => `Template tour failed: ${err instanceof Error ? err.message : String(err)}`,
      false,
      t1,
    );
  }

  return { recovered: false };
}

// ─────────────────────────────────────────────────────────────────────────────
// RECOVERY: DATA_INSUFFICIENT / SNAPSHOT_INSUFFICIENT
// ─────────────────────────────────────────────────────────────────────────────

export interface DataRecoveryContext {
  museumId: string;
  museumName: string;
  city: string;
  currentObjectCount: number;
  requiredMinimum: number;
  sectionNames?: string[];
  description?: string;
  website?: string;
  address?: string;
}

/**
 * Relaxed sufficiency threshold for resilience recovery.
 * Even 5 objects with template supplementation can produce a viable tour.
 */
export const RESILIENCE_MIN_OBJECTS = 5;

export async function recoverDataInsufficient(
  ctx: DataRecoveryContext,
  logger: RecoveryLogger,
): Promise<{ recovered: true; plan: VisitPlan; tier: TourQualityTier } | { recovered: false }> {
  const code = ctx.currentObjectCount < RESILIENCE_MIN_OBJECTS
    ? "TOUR_GEN.SNAPSHOT_INSUFFICIENT"
    : "TOUR_GEN.DATA_INSUFFICIENT";

  // Strategy 1: Universal provider might find more objects
  const t0 = Date.now();
  try {
    const { discoverMuseum } = await import("@/lib/providers/universal-museum-provider");
    const data = await discoverMuseum(
      ctx.museumId,
      ctx.museumName,
      ctx.city,
      ctx.address,
      ctx.website,
    );
    const discoveredCount = data.sections.reduce(
      (acc, s) => acc + (s.artworks?.length ?? 0),
      0,
    );
    const combinedCount = ctx.currentObjectCount + discoveredCount;

    if (combinedCount >= RESILIENCE_MIN_OBJECTS) {
      const sectionNames = data.sections.map((s) => s.name).filter(Boolean);
      const plan = generateTemplateTour({
        museumId: ctx.museumId,
        museumName: ctx.museumName,
        city: ctx.city,
        description: data.description || ctx.description,
        sectionNames: sectionNames.length > 0 ? sectionNames : ctx.sectionNames,
      });
      logger.logAttempt(
        code,
        "universal-provider+template",
        () =>
          `Universal provider found ${discoveredCount} more objects (total ${combinedCount}). ` +
          `Generated template tour with ${plan.stops.length} stops.`,
        true,
        t0,
      );
      return { recovered: true, plan, tier: "basic" };
    }

    logger.logAttempt(
      code,
      "universal-provider",
      () => `Universal provider found ${discoveredCount} objects, combined ${combinedCount} still below ${RESILIENCE_MIN_OBJECTS}`,
      false,
      t0,
    );
  } catch (err) {
    logger.logAttempt(
      code,
      "universal-provider",
      () => `Universal provider failed: ${err instanceof Error ? err.message : String(err)}`,
      false,
      t0,
    );
  }

  // Strategy 2: Pure template tour
  const t1 = Date.now();
  try {
    const plan = generateTemplateTour({
      museumId: ctx.museumId,
      museumName: ctx.museumName,
      city: ctx.city,
      description: ctx.description,
      sectionNames: ctx.sectionNames,
    });
    logger.logAttempt(
      code,
      "template-tour",
      () => `Pure template tour for "${ctx.museumName}" (${plan.stops.length} stops)`,
      true,
      t1,
    );
    return { recovered: true, plan, tier: "basic" };
  } catch (err) {
    logger.logAttempt(
      code,
      "template-tour",
      () => `Template tour failed: ${err instanceof Error ? err.message : String(err)}`,
      false,
      t1,
    );
  }

  return { recovered: false };
}

// ─────────────────────────────────────────────────────────────────────────────
// RECOVERY: QUALITY_GATE_FAILED
// ─────────────────────────────────────────────────────────────────────────────

export interface QualityGateRecoveryContext {
  plan: VisitPlan;
  qualityScore: number;
  canDegrade: boolean;
  hardRejectCodes: string[];
  softRejectCodes: string[];
  isRetry?: boolean;
}

export interface QualityRecoveryResult {
  recovered: true;
  plan: VisitPlan;
  tier: TourQualityTier;
  doubleLabeled?: boolean;
}

/**
 * Quality gate soft-fail: serve degraded tour with explicit labels.
 */
export function recoverQualityGateSoft(
  ctx: QualityGateRecoveryContext,
  logger: RecoveryLogger,
): QualityRecoveryResult {
  const code = "TOUR_GEN.QUALITY_GATE_FAILED";
  const t0 = Date.now();

  const plan: VisitPlan = {
    ...ctx.plan,
    degraded: {
      isDegraded: true,
      qualityScore: ctx.qualityScore,
      bannerMessage:
        "This tour didn't pass all quality checks. We're showing it with labels " +
        "so you know which parts may be less polished.",
      confidence: ctx.qualityScore >= 50 ? "standard" : "reduced",
      waivedIssues: ctx.softRejectCodes.map((code) => ({
        code,
        label: humanizeQualityCode(code),
      })),
    },
  };

  logger.logAttempt(
    code,
    "serve-degraded",
    () =>
      `Serving degraded tour (score ${ctx.qualityScore}/100, ` +
      `${ctx.softRejectCodes.length} waived issues)`,
    true,
    t0,
  );

  return { recovered: true, plan, tier: "degraded" };
}

/**
 * Quality gate hard-fail: retry with relaxed thresholds. If still failing,
 * serve with double labels (both degradation warning and accuracy caveat).
 */
export function recoverQualityGateHard(
  ctx: QualityGateRecoveryContext,
  logger: RecoveryLogger,
): QualityRecoveryResult {
  const code = "TOUR_GEN.QUALITY_GATE_FAILED";
  const t0 = Date.now();

  const allCodes = [...ctx.hardRejectCodes, ...ctx.softRejectCodes];
  const plan: VisitPlan = {
    ...ctx.plan,
    degraded: {
      isDegraded: true,
      qualityScore: ctx.qualityScore,
      bannerMessage:
        "This tour has significant quality issues that we couldn't fully resolve. " +
        "We're serving it so you still have guidance, but please note that some content " +
        "may be less accurate or engaging than our usual standard.",
      confidence: "reduced",
      waivedIssues: allCodes.map((code) => ({
        code,
        label: humanizeQualityCode(code),
      })),
    },
  };

  logger.logAttempt(
    code,
    ctx.isRetry ? "serve-double-labeled" : "serve-hard-degraded",
    () =>
      `Serving ${ctx.isRetry ? "double-labeled" : "hard-degraded"} tour ` +
      `(score ${ctx.qualityScore}/100, ${allCodes.length} issues)`,
    true,
    t0,
  );

  return { recovered: true, plan, tier: "degraded", doubleLabeled: ctx.isRetry };
}

// ─────────────────────────────────────────────────────────────────────────────
// FULL PIPELINE RESILIENCE WRAPPER
// ─────────────────────────────────────────────────────────────────────────────

export interface ResilienceResult {
  plan: VisitPlan;
  quality: TourQualityInfo;
  isRecovered: boolean;
  isTemplateTour: boolean;
}

/**
 * Last-resort wrapper: given a failure code and museum identity, attempt
 * every applicable recovery strategy. Returns a plan or null if the museum
 * truly cannot be identified.
 */
export async function attemptRecovery(
  failureCode: string,
  museum: MuseumStub,
  extraContext?: {
    currentObjectCount?: number;
    requiredMinimum?: number;
    sectionNames?: string[];
    description?: string;
    plan?: VisitPlan;
    qualityScore?: number;
    canDegrade?: boolean;
    hardRejectCodes?: string[];
    softRejectCodes?: string[];
    getStaleCachedData?: StaleCacheProbe["getStaleCachedData"];
  },
): Promise<ResilienceResult | null> {
  const logger = new RecoveryLogger();

  let result:
    | { recovered: true; plan: VisitPlan; tier: TourQualityTier }
    | { recovered: false }
    | null = null;

  switch (failureCode) {
    case "TOUR_GEN.MUSEUM_NOT_COVERED":
      result = await recoverMuseumNotCovered(museum, logger);
      break;

    case "TOUR_GEN.MUSEUM_DATA_UNAVAILABLE":
      result = await recoverMuseumDataUnavailable(
        {
          museumId: museum.id,
          museumName: museum.name,
          city: museum.city,
          getStaleCachedData: extraContext?.getStaleCachedData,
        },
        logger,
      );
      break;

    case "TOUR_GEN.SNAPSHOT_INSUFFICIENT":
    case "TOUR_GEN.DATA_INSUFFICIENT":
      result = await recoverDataInsufficient(
        {
          museumId: museum.id,
          museumName: museum.name,
          city: museum.city,
          currentObjectCount: extraContext?.currentObjectCount ?? 0,
          requiredMinimum: extraContext?.requiredMinimum ?? 30,
          sectionNames: extraContext?.sectionNames,
          description: extraContext?.description,
          website: museum.website,
          address: museum.address,
        },
        logger,
      );
      break;

    case "TOUR_GEN.QUALITY_GATE_FAILED": {
      if (!extraContext?.plan) break;
      const qCtx: QualityGateRecoveryContext = {
        plan: extraContext.plan,
        qualityScore: extraContext.qualityScore ?? 0,
        canDegrade: extraContext.canDegrade ?? false,
        hardRejectCodes: extraContext.hardRejectCodes ?? [],
        softRejectCodes: extraContext.softRejectCodes ?? [],
      };
      if (qCtx.canDegrade) {
        const qr = recoverQualityGateSoft(qCtx, logger);
        result = { recovered: true, plan: qr.plan, tier: qr.tier };
      } else {
        const qr = recoverQualityGateHard(qCtx, logger);
        result = { recovered: true, plan: qr.plan, tier: qr.tier };
      }
      break;
    }

    default:
      // Unknown failure code — try template as universal fallback
      if (museum.name && museum.city) {
        const t0 = Date.now();
        try {
          const plan = generateTemplateTour({
            museumId: museum.id,
            museumName: museum.name,
            city: museum.city,
            description: extraContext?.description,
            sectionNames: extraContext?.sectionNames,
          });
          logger.logAttempt(
            failureCode,
            "template-tour-fallback",
            () => `Fallback template tour for unknown failure "${failureCode}"`,
            true,
            t0,
          );
          result = { recovered: true, plan, tier: "basic" };
        } catch {
          logger.logAttempt(
            failureCode,
            "template-tour-fallback",
            () => `Template tour fallback failed for "${failureCode}"`,
            false,
            t0,
          );
        }
      }
  }

  if (!result || !result.recovered) {
    return null;
  }

  const quality = resolveTourQuality({
    isTemplateTour: result.tier === "basic",
    isDegraded: result.tier === "degraded",
    recoveryUsed: true,
  });
  quality.recoveryPath = logger.entries;

  return {
    plan: result.plan,
    quality,
    isRecovered: true,
    isTemplateTour: result.tier === "basic",
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function humanizeQualityCode(code: string): string {
  const map: Record<string, string> = {
    INSUFFICIENT_STOPS: "Tour has fewer stops than ideal",
    SCRIPT_TOO_SHORT: "Some narration scripts are shorter than expected",
    SCRIPT_TOO_LONG: "Some narration scripts exceed recommended length",
    NO_CONFLICTS: "Tour lacks challenging perspectives",
    NO_HUMAN_STORIES: "Tour could use more personal stories",
    MISSING_ENDING: "Tour ending could be stronger",
    GENERIC_CONTENT: "Some content is generic rather than specific",
    MISSING_PROVENANCE: "Data source labels are incomplete",
    FLAT_EMOTIONAL_RANGE: "Emotional variety could be wider",
    NO_HOOK: "Opening hook could be more engaging",
    NO_CONTEXT: "Historical context could be richer",
    FAMOUS_FIRST: "Route starts with the most famous piece",
    STARTS_MID_MUSEUM: "Route doesn't start near the entrance",
    SPATIAL_JUMP: "Walking route has a long jump between stops",
    MODERATION_BLOCK: "Content flagged by safety check",
    NARRATION_NOT_ARTWORK_SPECIFIC: "Narration not specific enough to the artwork",
  };
  return map[code] || code.replace(/_/g, " ").toLowerCase();
}
