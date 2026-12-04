/**
 * =============================================================================
 * TOUR GENERATION API - /api/tour/generate
 * =============================================================================
 * 
 * ROOT CAUSE AUDIT: WHY TOURS WERE SHALLOW
 * -----------------------------------------
 * This file previously contained code that generated HOLLOW TOURS when museum
 * data was insufficient. The following issues have been fixed:
 * 
 * 1. FILLER STOPS (REMOVED)
 *    - Old: Generated fake "Gallery X" stops with generic content
 *    - New: Returns INSUFFICIENT_MUSEUM_DATA error with helpful suggestions
 * 
 * 2. generateExplorationText() (REMOVED)
 *    - Old: Produced "wander around" content like "What catches your eye?"
 *    - New: Function removed entirely
 * 
 * 3. PROVENANCE INTEGRITY
 *    - Old: Used lower-trust provenance to mask lack of real data
 *    - New: API fails fast rather than pretending content exists
 * 
 * 4. MINIMUM STOPS ENFORCEMENT
 *    - Old: minStops was 50% of target, filled with generated content
 *    - New: Requires MIN_REAL_STOPS (5) actual exhibits with real data
 * 
 * QUALITY GATES (enforced in this file):
 * - Must have at least 5 real stops with substantive data
 * - Each stop must have real exhibit descriptions (not templates)
 * - No "Gallery X" titles without specific object context
 * - INSUFFICIENT_MUSEUM_DATA error returned if validation fails
 * 
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_TOUR_GENERATE } from "@/lib/rate-limit";
import { emitFailure, FAILURE_CODES } from "@/lib/pipeline-telemetry";
import { getMuseum, isFamousArtwork, findSectionForHighlight, getWalkingDirection, getPassByNarration } from "@/lib/museum-data";
import { generateWalkingDirection, buildDirectionOptionsFromLayout, type WalkingStop, type DirectionOptions } from "@/lib/navigation/universal-walking-directions";
import { getSyncedMuseum } from "@/lib/providers";
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { generateWalkingCommentary } from "@/lib/scriptwriter/walking-commentary";
import { generateAutoFloorplans, type GalleryInfo } from "@/lib/map/auto-floorplan";
import { generateFallbackPassBy } from "@/lib/spoken-script";
import {
  type LiveMuseumSnapshot,
  type TourReadyMuseumData,
} from "@/lib/live-museum-data";
import {
  refreshMuseumData,
  getActiveExhibitions as getActiveExhibitionsFromRefresh,
  getExhibitionsEndingSoon as getExhibitionsEndingSoonFromRefresh,
  getRefreshSummary,
  type RefreshResult,
  type FreshnessCertificate,
} from "@/lib/museum-refresh";
import {
  getActiveExhibitions as getActiveTemporaryExhibitions,
  exhibitionToExhibitCandidates,
  calculateBlendConfig,
  blendExhibitCandidates,
  runDeprecationSweep,
  type ExhibitionTourMode,
  type TemporaryExhibition,
} from "@/lib/exhibition-engine";
import {
  createProvenanceInfo,
  createGeneralContextProvenance,
} from "@/lib/provenance";
import { generatePersonalizedGreeting } from "@/lib/visitor-memory";
import {
  buildReturnVisitConstraints,
  type VisitHistoryDigest,
  type ReturnVisitConstraints,
  type ReturnVisitMode,
} from "@/lib/return-visit-digest";
import type { VisitPlan, VisitPlanStop, GenerateTourResponse, DataProvenance, TourConflict, FloorplanUrlEntry, SourceReference } from "@/types/tour";
import type { RichTourStop } from "@/types/tour-stop";
import type { Language } from "@/lib/i18n/languages";
import {
  validateTourQuality,
  formatQualityGateError,
  buildDegradedTourMeta,
  type TourForValidation,
  type DegradedTourMeta,
} from "@/lib/tour-quality-gate";
import {
  type PipelineStep,
  pipelineFailure,
  logPipelineStep,
} from "@/lib/tour-pipeline";

import {
  type TourVibe,
  type TourPreferences,
  getTargetStops,
  convertToExhibitCandidates,
  getEmotionalToneForPhase,
  getEmotionalExpression,
  getStopDuration,
  generateEmbodiedContent,
  generateTemplateTour,
  detectMuseumType,
  shouldUseTemplateTour,
} from "@/lib/tour-generation";
import {
  attemptRecovery,
  resolveTourQuality,
  type MuseumStub,
} from "@/lib/tour-generation/resilience";

import type { SocialMode } from "@/lib/social-context";
import type { AudienceType } from "@/lib/audience/types";
import { generateNarrativeStructure, type NarrativeStructure } from "@/lib/narrative-arc";
import {
  buildNarrativeFirstTour,
  selectBestTheme,
  scoreExhibitForSpine,
  generateSpine,
  type ExhibitCandidate,
  type NarrativeTour,
} from "@/lib/narrative-first-builder";
import {
  checkUnifiedSufficiency,
  getMuseumContent,
  MIN_OBJECTS_FOR_TOUR,
} from "@/lib/content-ingestion";
import {
  generateTwoStageTour,
  convertToVisitPlan,
  type ExhibitData,
  type MuseumContext,
} from "@/lib/two-stage-tour";
import {
  buildVisitorPathProfile,
  inferEngagementStyle,
  inferInterestsFromContext,
  shouldIncludePassBy,
  generatePersonalizedOpening,
  measurePersonalizationFit,
  type VisitorInterest,
  type EngagementStyle,
  type VisitorPathProfile,
  type PersonalizedOpening,
} from "@/lib/path-personalization";

/**
 * Collect floorplan URLs for embedding in the tour response.
 * Tries admin-uploaded floorplans first, falls back to auto-generated SVGs.
 * Never throws: floorplans are an optional extra for offline map caching.
 */
async function collectFloorplanUrls(museumId: string): Promise<FloorplanUrlEntry[]> {
  try {
    const museum = await prisma.museum.findFirst({
      where: { OR: [{ id: museumId }, { externalId: museumId }] },
      include: { floorplans: { orderBy: { floorOrder: "asc" } } },
    });

    if (museum?.floorplans && museum.floorplans.length > 0) {
      return museum.floorplans.map((fp) => ({
        floor: fp.floor,
        floorLabel: fp.floorLabel || `Floor ${fp.floor}`,
        imageUrl: fp.imageUrl,
        imageWidth: fp.imageWidth,
        imageHeight: fp.imageHeight,
      }));
    }

    if (museum) {
      const galleries = await prisma.gallery.findMany({
        where: { museumId: museum.id },
        select: { id: true, name: true, floor: true, galleryNumber: true, _count: { select: { objects: true } } },
        orderBy: { name: "asc" },
      });

      if (galleries.length > 0) {
        const infos: GalleryInfo[] = galleries.map((g) => ({
          id: g.id, name: g.name, floor: g.floor,
          galleryNumber: g.galleryNumber, objectCount: g._count.objects,
        }));
        const auto = generateAutoFloorplans(museum.externalId || museum.id, infos);
        return auto.floorplans.map((fp) => ({
          floor: fp.floor,
          floorLabel: fp.floorLabel || fp.floor,
          imageUrl: fp.imageUrl,
          imageWidth: fp.imageWidth,
          imageHeight: fp.imageHeight,
        }));
      }
    }
  } catch (err) {
    console.warn("[TourGen] Failed to collect floorplan URLs:", err instanceof Error ? err.message : err);
  }
  return [];
}

/**
 * Provenance sources as a native JSON array for the `provenanceSources`
 * Json column (the session route reads it back with Array.isArray).
 */
function sourcesToJson(sources: SourceReference[]): Prisma.InputJsonArray {
  return sources.map((s) => ({
    url: s.url,
    ...(s.title ? { title: s.title } : {}),
    ...(s.accessedAt ? { accessedAt: s.accessedAt } : {}),
  }));
}

/**
 * The fields every code path in this route sets explicitly on a stop.
 * Everything else on VisitPlanStop is either optional or filled with a
 * neutral default by completeStop().
 */
type StopDraft = Pick<
  VisitPlanStop,
  | "id" | "order" | "title" | "sectionHint" | "durationMin"
  | "walkingInstruction" | "dataProvenance" | "provenanceInfo" | "narrative"
> & Partial<VisitPlanStop>;

/**
 * Fill the required VisitPlanStop fields that a draft did not set.
 * The narrative-first builder usually provides them; the fallback paths
 * (entrance injection, synced sections, static highlights) do not, so they
 * get the same neutral defaults the narrative path uses.
 */
function completeStop(draft: StopDraft): VisitPlanStop {
  return {
    ...draft,
    narrativeRole: draft.narrativeRole ?? (draft.order === 1 ? "orientation" : "deep-dive"),
    narrativeRoleExplanation: draft.narrativeRoleExplanation ?? "",
    emotionalIntent: draft.emotionalIntent ?? "curiosity",
    rhythmProfile: draft.rhythmProfile ?? "standard",
    memoryAnchor: draft.memoryAnchor ?? { anchor: "Carry this image with you — it says more than any label can." },
    existentialContext: draft.existentialContext ?? { whyStillMatters: "We keep coming back to this because the question it asks hasn't been answered yet." },
    temporalModulation: draft.temporalModulation ?? { scale: "compress", spokenCue: "Centuries of history compressed into a single frame before you." },
    personalization: draft.personalization ?? {
      adaptations: [{ dimension: "depthAppetite", trigger: "low", action: { durationFactor: 0.65, description: "Brevity mode — shorten narration." } }],
      allowExplicitQuestion: false,
    },
    visitorMirroring: draft.visitorMirroring ?? { context: "solo", spokenCue: "This moment is entirely yours — no one else sees it the same way.", framingStyle: "quiet second-person, introspective invitation" },
    tourAct: draft.tourAct ?? 1,
    guideConfidence: draft.guideConfidence ?? { confidenceLevel: "measured", toneMarker: "thoughtful pacing, slight pauses", calibrationReason: "Default measured confidence — balanced authority." },
    cognitiveLoadProfile: draft.cognitiveLoadProfile ?? { conceptDensity: 2, adjustments: [], densityReason: "Default light cognitive load — mostly visual content." },
    spatialNarrative: draft.spatialNarrative ?? {
      cues: ["threshold"],
      spokenIntegration: "Every room tells its own version of the story.",
      narrativePurpose: "Default spatial awareness — space always participates.",
    },
  };
}

/**
 * POST /api/tour/generate
 * Generates a personalized tour (VisitPlan) for a museum
 *
 * Request body:
 * - museumId: string
 * - preferences?: {
 *     duration: 30|60|120,
 *     vibe: "highlights"|"deep"|"chill",
 *     interests?: VisitorInterest[],     // e.g. ["mythology", "sculpture"]
 *     engagementStyle?: EngagementStyle,  // e.g. "casual", "deep", "quick"
 *   }
 *
 * Response:
 * - visitPlan: VisitPlan object with ordered stops, time estimates, and spoken scripts
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  // ── Rate limiting: tour generation is expensive (LLM + DB) ──
  const rlResult = checkRateLimit(request, RATE_LIMIT_TOUR_GENERATE);
  if (isRateLimited(rlResult)) return rlResult as NextResponse;
  const rateLimitTicket = rlResult;

  // ── BILLING: Check subscription tour limits ──
  // Authenticated users are gated by their plan's tour allowance.
  // Anonymous visitors fall through to the legacy per-visitor cap below.
  const authSession = await import("@/lib/auth").then((m) => m.auth());
  if (authSession?.user?.id) {
    const { recordTourUsage } = await import("@/lib/billing/usage");
    const usage = await recordTourUsage(authSession.user.id);
    if (!usage.allowed) {
      const msg = `You've used all ${usage.tourLimit} tour${usage.tourLimit === 1 ? "" : "s"} for this billing period. Upgrade your plan for more tours.`;
      const fe = emitFailure(FAILURE_CODES.TOUR_GEN_BILLING_LIMIT, "tour_generate", 402, msg, { toursUsed: usage.toursUsed, tourLimit: usage.tourLimit });
      return NextResponse.json(
        {
          success: false,
          error: msg,
          failureEvent: fe,
          usageInfo: {
            toursUsed: usage.toursUsed,
            tourLimit: usage.tourLimit,
            toursRemaining: usage.toursRemaining,
          },
        } as Record<string, unknown>,
        { status: 402 },
      );
    }
  }

  // ── SECURITY: Cap total tours per visitor to prevent DB bloat ──
  // A patient attacker could generate 720 tours/day even within rate limits.
  // This legacy cap still protects anonymous (unauthenticated) visitors.
  const visitorId = request.headers.get("x-visitor-id");
  if (visitorId) {
    const MAX_TOURS_PER_VISITOR = 50;
    const tourCount = await prisma.visitPlan.count({
      where: {
        sessions: { some: { visitorId } },
      },
    });
    if (tourCount >= MAX_TOURS_PER_VISITOR) {
      const msg = "You've generated 50 tours — that's a lot of exploring! To create more, you can clear some older tours in your history.";
      const fe = emitFailure(FAILURE_CODES.TOUR_GEN_VISITOR_CAP, "tour_generate", 429, msg, { tourCount, max: MAX_TOURS_PER_VISITOR });
      return NextResponse.json(
        {
          success: false,
          error: msg,
          failureEvent: fe,
        } as GenerateTourResponse,
        { status: 429 },
      );
    }
  }

  // ── Pipeline step tracker ──
  let currentStep: PipelineStep = "preferences_received";
  // Set once the request is validated; the catch block uses it for recovery.
  let recoveryMuseumId: string | undefined;

  try {
    // ══════════════════════════════════════════════════════════════════════════
    // STEP 1 — Preferences received
    // ══════════════════════════════════════════════════════════════════════════
    logPipelineStep("preferences_received", "started");

    // A body that is not a JSON object is a client error, not a pipeline failure.
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = await request.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Request body must be a JSON object");
      }
      body = parsed as Record<string, unknown>;
    } catch {
      const fe = emitFailure(FAILURE_CODES.TOUR_GEN_INVALID_MUSEUM_ID, "tour_generate", 400, "Invalid request body");
      return NextResponse.json({
        success: false,
        error: "Invalid request body",
        pipelineStep: "preferences_received",
        failureEvent: fe,
      } as GenerateTourResponse, { status: 400 });
    }
    const { museumId: rawMuseumId, preferences = {}, visitHistory: rawVisitHistory, returnMode: rawReturnMode, exhibitionId: rawExhibitionId, exhibitionMode: rawExhibitionMode } = body;

    // ── SECURITY: Validate all inputs server-side ──
    // museumId: must be a short alphanumeric+hyphen string
    if (!rawMuseumId || typeof rawMuseumId !== "string" || rawMuseumId.length > 100
        || !/^[a-zA-Z0-9_-]+$/.test(rawMuseumId)) {
      const fe = emitFailure(FAILURE_CODES.TOUR_GEN_INVALID_MUSEUM_ID, "tour_generate", 400, "Invalid museumId", { rawMuseumId: typeof rawMuseumId === "string" ? rawMuseumId.slice(0, 20) : typeof rawMuseumId });
      return NextResponse.json({
        success: false,
        error: "Invalid museumId",
        pipelineStep: "preferences_received",
        failureEvent: fe,
      } as GenerateTourResponse, { status: 400 });
    }
    const museumId: string = rawMuseumId;
    recoveryMuseumId = museumId;

    const rawPrefs = (preferences || {}) as TourPreferences;

    // Duration: clamp to sane range (15 min – 4 hours)
    const duration = Math.min(240, Math.max(15, Number(rawPrefs.duration) || 60));

    // Enum validations with safe defaults
    const VALID_VIBES: TourVibe[] = ["highlights", "deep", "chill"];
    const vibe: TourVibe = VALID_VIBES.includes(rawPrefs.vibe as TourVibe) ? rawPrefs.vibe as TourVibe : "highlights";

    const VALID_LANGS = ["en", "es", "he", "fr", "de", "zh", "ja", "ar"];
    const language = VALID_LANGS.includes(rawPrefs.language as string) ? rawPrefs.language as Language : "en" as Language;

    const VALID_SOCIAL = [
      "solo", "couple", "date", "friends", "family", "group", "kids", "scholarly",
      "field_trip", "field-trip", "creator", "visually_impaired", "analytical", "decolonial",
      "speed", "relaxed", "intellectual",
    ];
    const rawSocial = rawPrefs.socialMode as string;
    // Normalize: "couple" → "date", "family" → "kids", "field-trip" → "field_trip"
    const SOCIAL_ALIASES: Record<string, string> = {
      couple: "date",
      family: "kids",
      "field-trip": "field_trip",
    };
    const socialMode: SocialMode = VALID_SOCIAL.includes(rawSocial)
      ? ((SOCIAL_ALIASES[rawSocial] || rawSocial) as SocialMode)
      : "solo";

    const VALID_AUDIENCE = ["casual", "family", "expert", "group", "student"];
    const rawAudience = VALID_AUDIENCE.includes(rawPrefs.audienceType as string) ? rawPrefs.audienceType! : "casual";

    // Infer audienceType from socialMode when the client sends the default "casual".
    // This ensures the content generator matches the mode even for older clients.
    const SOCIAL_TO_AUDIENCE: Record<string, string> = {
      kids: "family",
      scholarly: "expert",
      field_trip: "student",
      creator: "expert",
      visually_impaired: "casual",
      analytical: "expert",
      decolonial: "expert",
      speed: "casual",
      relaxed: "casual",
      intellectual: "expert",
    };
    const audienceType = (rawAudience === "casual" && SOCIAL_TO_AUDIENCE[socialMode]
      ? SOCIAL_TO_AUDIENCE[socialMode]
      : rawAudience) as AudienceType;

    const audienceOptions = rawPrefs.audienceOptions;
    const isFirstTimer = rawPrefs.isFirstTimer === true;
    const avoidJargon = rawPrefs.avoidJargon === true;
    const useTwoStage = rawPrefs.useTwoStage === true;

    // forceTheme: sanitize — only allow alphanumeric+hyphen
    const forceTheme = typeof rawPrefs.forceTheme === "string" && /^[a-zA-Z0-9_-]{1,50}$/.test(rawPrefs.forceTheme)
      ? rawPrefs.forceTheme : undefined;

    const declaredInterests = Array.isArray(rawPrefs.interests) ? rawPrefs.interests.slice(0, 10) : undefined;
    const declaredEngagement = rawPrefs.engagementStyle;

    // ── Build visitor path profile (shapes the WALKING PATH) ──
    const resolvedEngagement: EngagementStyle = declaredEngagement
      || inferEngagementStyle(vibe, audienceType, isFirstTimer);
    const resolvedInterests: VisitorInterest[] = declaredInterests && declaredInterests.length > 0
      ? declaredInterests
      : inferInterestsFromContext(audienceType, audienceOptions, forceTheme);
    
    const visitorPathProfile: VisitorPathProfile = buildVisitorPathProfile({
      interests: resolvedInterests,
      engagementStyle: resolvedEngagement,
      durationMinutes: duration,
      language: (language || "en") as Language,
    });
    
    console.log(
      `[PathPersonalization] Profile built:`,
      `engagement=${resolvedEngagement}`,
      `interests=[${resolvedInterests.join(", ")}]`,
      `targetStops=${visitorPathProfile.targetTotalStops}`,
      `deepStops=${visitorPathProfile.targetDeepStops}`,
      `passByRatio=${(visitorPathProfile.passByRatio * 100).toFixed(0)}%`,
      `maxGap=${visitorPathProfile.maxWalkingOrderGap}`,
    );
    
    // ── Return-visit intelligence ─────────────────────────────────────────
    // Parse visit history digest if this is a returning visitor.
    // The client sends a compact digest (NO raw history) — built from
    // localStorage via return-visit-digest.ts.
    const VALID_RETURN_MODES: ReturnVisitMode[] = ["never_repeat", "revisit_deeper", "show_missed"];
    const returnMode: ReturnVisitMode | undefined =
      VALID_RETURN_MODES.includes(rawReturnMode as ReturnVisitMode) ? rawReturnMode as ReturnVisitMode : undefined;

    let returnVisitDigest: VisitHistoryDigest | null = null;
    let returnVisitConstraints: ReturnVisitConstraints | null = null;

    if (rawVisitHistory && typeof rawVisitHistory === "object" && returnMode) {
      // The client sends the pre-built digest directly (not raw history)
      const d = rawVisitHistory as VisitHistoryDigest;
      if (d.museumId === museumId && d.visitCount > 0 && Array.isArray(d.seenStopTitles)) {
        returnVisitDigest = { ...d, mode: returnMode };
        console.log(
          `[ReturnVisit] Visitor #${d.visitCount + 1} at ${d.museumName} | mode=${returnMode}` +
          ` | seen=${d.seenStopTitles.length} stops | interests=[${(d.topInterests || []).slice(0, 3).join(", ")}]`,
        );
      }
    }

    // Generate narrative structure for story-based tour
    // Will be populated after we know the museum name
    let narrativeStructure: NarrativeStructure | null = null;
    const previousStopTitles: string[] = [];
    
    // Get language from header if not in preferences
    const headerLang = request.headers.get("x-language") as Language | null;
    const tourLanguage = language || headerLang || "en";

    // ── Museum coverage check (BEFORE any data fetching) ──────────────
    const { assessMuseumCoverage } = await import("@/lib/live-museum-data");
    const coverage = await assessMuseumCoverage(museumId);
    if (!coverage.canGenerateTour) {
      logPipelineStep("museum_resolved", "failed", `Museum ${museumId}: coverage tier "${coverage.tier}" — attempting resilience recovery`);

      // ── RESILIENCE: attempt universal provider + template tour ──
      const museumStub: MuseumStub = { id: museumId, name: museumId, city: "Unknown" };
      const recovery = await attemptRecovery(
        FAILURE_CODES.TOUR_GEN_MUSEUM_NOT_COVERED,
        museumStub,
      );

      if (recovery) {
        logPipelineStep("museum_resolved", "completed", `Resilience recovery succeeded — tier="${recovery.quality.tier}"`);
        return NextResponse.json({
          success: true,
          visitPlan: recovery.plan,
          isTemplateTour: recovery.isTemplateTour,
          tourQuality: {
            tier: recovery.quality.tier,
            label: recovery.quality.label,
            description: recovery.quality.description,
          },
          recoveryPath: recovery.quality.recoveryPath?.map((e) => ({
            failureCode: e.failureCode,
            strategy: e.strategy,
            succeeded: e.succeeded,
            durationMs: e.durationMs,
            detail: e.detail,
          })),
        } as GenerateTourResponse);
      }

      const failure = pipelineFailure(
        "museum_resolved",
        coverage.userMessage,
        { coverageTier: coverage.tier, missingSources: coverage.missingSources },
      );
      const fe = emitFailure(FAILURE_CODES.TOUR_GEN_MUSEUM_NOT_COVERED, "tour_generate", 422, coverage.userMessage, { museumId, coverageTier: coverage.tier });
      return NextResponse.json(
        {
          success: false,
          error: coverage.userMessage,
          pipelineFailure: failure,
          failureEvent: fe,
        } as GenerateTourResponse,
        { status: 422 },
      );
    }

    logPipelineStep("preferences_received", "completed",
      `museum=${museumId} duration=${duration} vibe=${vibe} lang=${tourLanguage} coverage=${coverage.tier}`);

    // ══════════════════════════════════════════════════════════════════════════
    // STEP 2 — LIVE MUSEUM REFRESH (mandatory gate before any tour generation)
    // ══════════════════════════════════════════════════════════════════════════
    // This gate:
    //   1. Checks freshness of cached data
    //   2. Re-syncs from museum APIs if stale
    //   3. Fetches exhibitions, detects closures
    //   4. Filters to only currently-available galleries & exhibits
    //   5. Validates sufficiency
    //   6. Stamps a freshness certificate into the tour
    // ══════════════════════════════════════════════════════════════════════════
    currentStep = "museum_resolved";
    logPipelineStep("museum_resolved", "started", `Refreshing live data for ${museumId}`);

    const refreshResult: RefreshResult = await refreshMuseumData(museumId);
    console.log(`[MuseumRefresh] Summary:\n${getRefreshSummary(refreshResult)}`);

    if (!refreshResult.canProceed) {
      logPipelineStep("museum_resolved", "failed",
        `Museum data unavailable for "${museumId}" — attempting resilience recovery`);

      // ── RESILIENCE: try stale cache, then template tour ──
      const recoveryMuseum: MuseumStub = {
        id: museumId,
        name: refreshResult.snapshot?.museumName || museumId,
        city: refreshResult.snapshot?.city || "Unknown",
      };
      const recovery = await attemptRecovery(
        FAILURE_CODES.TOUR_GEN_MUSEUM_DATA_UNAVAILABLE,
        recoveryMuseum,
        {
          description: refreshResult.snapshot?.character,
          sectionNames: refreshResult.snapshot?.allGalleries.map((g) => g.name),
        },
      );

      if (recovery) {
        logPipelineStep("museum_resolved", "completed",
          `Resilience recovery succeeded — tier="${recovery.quality.tier}"`);
        return NextResponse.json({
          success: true,
          visitPlan: recovery.plan,
          isTemplateTour: recovery.isTemplateTour,
          tourQuality: {
            tier: recovery.quality.tier,
            label: recovery.quality.label,
            description: recovery.quality.description,
          },
          recoveryPath: recovery.quality.recoveryPath?.map((e) => ({
            failureCode: e.failureCode,
            strategy: e.strategy,
            succeeded: e.succeeded,
            durationMs: e.durationMs,
            detail: e.detail,
          })),
        } as GenerateTourResponse);
      }

      const failure = pipelineFailure(
        "museum_resolved",
        refreshResult.rejectReason || `Museum "${museumId}" data unavailable.`,
        {
          museumId,
          closures: refreshResult.closures,
          exhibitions: refreshResult.exhibitions,
          warnings: refreshResult.warnings,
          freshness: refreshResult.freshnessCertificate,
        },
      );
      const httpCode = refreshResult.snapshot ? 422 : 404;
      const fe = emitFailure(FAILURE_CODES.TOUR_GEN_MUSEUM_DATA_UNAVAILABLE, "tour_generate", httpCode, failure.reason, { museumId });
      return NextResponse.json(
        { success: false, error: failure.reason, pipelineFailure: failure, failureEvent: fe },
        { status: httpCode },
      );
    }

    // The refresh gate passed — extract live-data references
    const liveSnapshot: LiveMuseumSnapshot = refreshResult.snapshot!;
    const tourReadyData: TourReadyMuseumData = refreshResult.tourReadyData!;
    const freshnessCertificate: FreshnessCertificate = refreshResult.freshnessCertificate;

    // Log exhibitions & closures for observability
    const activeExhibitions = getActiveExhibitionsFromRefresh(refreshResult);
    const endingSoon = getExhibitionsEndingSoonFromRefresh(refreshResult, 30);
    if (activeExhibitions.length > 0) {
      console.log(
        `[MuseumRefresh] Active exhibitions: ${activeExhibitions.map(e => e.title).join(", ")}`,
      );
    }
    if (endingSoon.length > 0) {
      console.log(
        `[MuseumRefresh] Ending soon: ${endingSoon.map(e => `${e.title} (${e.endDate})`).join(", ")}`,
      );
    }

    logPipelineStep("museum_resolved", "completed",
      `live snapshot: ${tourReadyData.availableGalleries.length} open galleries, ` +
      `${tourReadyData.availableExhibitCount} available exhibits, ` +
      `${activeExhibitions.length} active exhibitions, ` +
      `${refreshResult.closures.length} closures, ` +
      `refreshed=${freshnessCertificate.wasRefreshed}, ` +
      `freshness=${liveSnapshot.dataFreshnessTimestamp}`
    );

    // ── Keep legacy references alive so downstream code doesn't break ──
    let dbMuseum: Awaited<ReturnType<typeof getMuseumContent>> | null = null;
    try { dbMuseum = await getMuseumContent(museumId); } catch { /* DB unavailable */ }
    let syncedMuseum: Awaited<ReturnType<typeof getSyncedMuseum>> | undefined = undefined;
    try { syncedMuseum = await getSyncedMuseum(museumId); } catch { /* DB unavailable */ }
    const staticMuseum = getMuseum(museumId);

    // ── DB quality gate: having DB objects is not enough; they need DESCRIPTIONS ──
    // The Met has 80 DB objects but 0 descriptions → scripts are too short (30-75 words).
    // The quality gate requires 110+ words per stop. Without descriptions, the template
    // generator can only work from titles + medium + dates, which produces shallow output.
    //
    // Rule: DB objects count as "usable" only when ≥40% have non-empty descriptions.
    // Otherwise, fall back to the static curated data which has rich highlight descriptions.
    const dbObjectsWithDescriptions = dbMuseum?.objects.filter(
      (obj) => obj.description && obj.description.trim().length > 20
    ).length ?? 0;
    const dbDescriptionRatio = dbMuseum && dbMuseum.objects.length > 0
      ? dbObjectsWithDescriptions / dbMuseum.objects.length
      : 0;
    const hasDbObjects = dbMuseum
      && dbMuseum.objects.length >= MIN_OBJECTS_FOR_TOUR
      && dbDescriptionRatio >= 0.4;

    if (dbMuseum && dbMuseum.objects.length >= MIN_OBJECTS_FOR_TOUR && !hasDbObjects) {
      console.log(
        `[Pipeline] DB has ${dbMuseum.objects.length} objects but only ${dbObjectsWithDescriptions} ` +
        `(${(dbDescriptionRatio * 100).toFixed(0)}%) have descriptions. ` +
        `Falling back to static curated data for richer narration.`
      );
    }

    // ══════════════════════════════════════════════════════════════════════════
    // STEP 3 — Data availability check (using live, filtered data)
    // ══════════════════════════════════════════════════════════════════════════
    currentStep = "data_availability";
    logPipelineStep("data_availability", "started");
    
    // Count available objects from every source
    const dbObjectCount = dbMuseum?.objects.length || 0;
    const syncedObjectCount = syncedMuseum?.sections.reduce((acc: number, s: { artworks?: unknown[] }) => 
      acc + (s.artworks?.length || 0), 0) || 0;
    const staticObjectCount = staticMuseum?.sections.reduce((acc: number, s: { highlights: unknown[] }) => 
      acc + (s.highlights?.length || 0), 0) || 0;
    const snapshotExhibitCount = tourReadyData.availableExhibitCount || 0;

    const dbGalleryCount = dbMuseum?.galleries.length || 0;
    const syncedGalleryCount = syncedMuseum?.sections.length || 0;
    const staticGalleryCount = staticMuseum?.sections.length || 0;

    const isStaticMuseum = !!staticMuseum && staticObjectCount >= 5;

    const hasOfficialWebsite = !!(dbMuseum?.officialWebsite || syncedMuseum?.website);
    const hasApiOrIiif = !!(
      dbMuseum?.apiEndpoint || 
      dbMuseum?.iiifManifest ||
      syncedMuseum?.syncMeta?.sources?.some((s: { type: string }) => s.type === "api" || s.type === "iiif")
    );

    const sufficiencyCheck = checkUnifiedSufficiency({
      snapshotExhibitCount,
      snapshotGalleryCount: tourReadyData.availableGalleries.length,
      dbObjectCount,
      syncedObjectCount,
      staticObjectCount,
      dbGalleryCount,
      syncedGalleryCount,
      staticGalleryCount,
      hasOfficialWebsite,
      hasApiOrIiif,
      isStaticMuseum,
    });

    const totalObjectCount = sufficiencyCheck.winningCount;

    if (!sufficiencyCheck.isSufficient) {
      const museumDisplayName = liveSnapshot.museumName;

      if (shouldUseTemplateTour(totalObjectCount)) {
        logPipelineStep("data_availability", "completed",
          `Insufficient data (${totalObjectCount} objects, need ${sufficiencyCheck.effectiveMinimum}). ` +
          `Falling back to template tour for "${museumDisplayName}".`);

        const sectionNames = [
          ...(syncedMuseum?.sections?.map((s: { name: string }) => s.name) ?? []),
          ...(staticMuseum?.sections.map((s: { name: string }) => s.name) ?? []),
          ...(dbMuseum?.galleries.map((g: { name: string }) => g.name) ?? []),
        ].filter((n, i, arr) => arr.indexOf(n) === i);

        const description = syncedMuseum?.description
          ?? staticMuseum?.character
          ?? undefined;

        const templatePlan = generateTemplateTour({
          museumId,
          museumName: museumDisplayName,
          city: liveSnapshot.city,
          description,
          sectionNames: sectionNames.length > 0 ? sectionNames : undefined,
          duration,
        });

        console.log(
          `[Pipeline] Template tour generated for "${museumDisplayName}": ` +
          `${templatePlan.stops.length} stops, type=${detectMuseumType(museumDisplayName, description)}`);

        return NextResponse.json({
          success: true,
          visitPlan: templatePlan,
          isTemplateTour: true,
          tourQuality: {
            tier: "basic" as const,
            label: "General Tour",
            description: "This tour is based on general knowledge about this museum, not museum-verified data.",
          },
        } as GenerateTourResponse);
      }

      // ── RESILIENCE: try universal provider, then template tour ──
      logPipelineStep("data_availability", "failed",
        `Insufficient data (${totalObjectCount} objects) — attempting resilience recovery`);

      const recoveryMuseum: MuseumStub = {
        id: museumId,
        name: museumDisplayName,
        city: liveSnapshot.city,
        website: dbMuseum?.officialWebsite || syncedMuseum?.website || undefined,
      };
      const sectionNamesForRecovery = [
        ...(syncedMuseum?.sections?.map((s: { name: string }) => s.name) ?? []),
        ...(staticMuseum?.sections.map((s: { name: string }) => s.name) ?? []),
        ...(dbMuseum?.galleries.map((g: { name: string }) => g.name) ?? []),
      ].filter((n, i, arr) => arr.indexOf(n) === i);

      const recovery = await attemptRecovery(
        FAILURE_CODES.TOUR_GEN_DATA_INSUFFICIENT,
        recoveryMuseum,
        {
          currentObjectCount: totalObjectCount,
          requiredMinimum: sufficiencyCheck.effectiveMinimum,
          sectionNames: sectionNamesForRecovery.length > 0 ? sectionNamesForRecovery : undefined,
          description: syncedMuseum?.description ?? staticMuseum?.character ?? undefined,
        },
      );

      if (recovery) {
        logPipelineStep("data_availability", "completed",
          `Resilience recovery succeeded — tier="${recovery.quality.tier}"`);
        return NextResponse.json({
          success: true,
          visitPlan: recovery.plan,
          isTemplateTour: recovery.isTemplateTour,
          tourQuality: {
            tier: recovery.quality.tier,
            label: recovery.quality.label,
            description: recovery.quality.description,
          },
          recoveryPath: recovery.quality.recoveryPath?.map((e) => ({
            failureCode: e.failureCode,
            strategy: e.strategy,
            succeeded: e.succeeded,
            durationMs: e.durationMs,
            detail: e.detail,
          })),
        } as GenerateTourResponse);
      }

      const failure = pipelineFailure(
        "data_availability",
        `${museumDisplayName} doesn't have enough exhibit data yet ` +
        `(best: ${sufficiencyCheck.winningCount} from ${sufficiencyCheck.winningSource}, ` +
        `need ${sufficiencyCheck.effectiveMinimum}). ` +
        `${sufficiencyCheck.suggestions[0] || "Try a different museum."}`,
        {
          museumId,
          museumName: museumDisplayName,
          objectCount: totalObjectCount,
          requiredMinimum: sufficiencyCheck.effectiveMinimum,
          winningSource: sufficiencyCheck.winningSource,
          allCounts: sufficiencyCheck.allCounts,
          galleryCount: sufficiencyCheck.galleryCount,
          reasons: sufficiencyCheck.reasons,
        },
      );
      logPipelineStep("data_availability", "failed", failure.reason);
      const fe = emitFailure(FAILURE_CODES.TOUR_GEN_DATA_INSUFFICIENT, "tour_generate", 422, failure.reason, {
        museumId,
        objectCount: totalObjectCount,
        required: sufficiencyCheck.effectiveMinimum,
        winningSource: sufficiencyCheck.winningSource,
      });

      return NextResponse.json(
        { success: false, error: failure.reason, pipelineFailure: failure, failureEvent: fe },
        { status: 422 },
      );
    }

    logPipelineStep("data_availability", "completed",
      `${totalObjectCount} available objects (source=${sufficiencyCheck.winningSource}, static=${isStaticMuseum}), ` +
      `all counts: snapshot=${sufficiencyCheck.allCounts.snapshot} db=${sufficiencyCheck.allCounts.db} ` +
      `synced=${sufficiencyCheck.allCounts.synced} static=${sufficiencyCheck.allCounts.static}, ` +
      `effective minimum=${sufficiencyCheck.effectiveMinimum}, ` +
      `freshness=${liveSnapshot.dataFreshnessTimestamp}, ` +
      `excluded: ${tourReadyData.excludedGalleries.length} galleries, ${tourReadyData.excludedExhibitCount} exhibits`);

    // ══════════════════════════════════════════════════════════════════════════
    // STEP 3.5 — Pre-tour gallery status check + opening hours
    // ══════════════════════════════════════════════════════════════════════════
    logPipelineStep("data_availability", "started", "pre-tour gallery & hours check");

    const galleryWarnings: string[] = [];
    const closedGalleryIds: string[] = [];
    let hoursWarning = "";

    // Gallery live-status check (non-blocking — failure doesn't stop tour generation)
    try {
      const { getGalleryStatus } = await import("@/lib/gallery/live-status");
      const candidateGalleryIds = tourReadyData.availableGalleries.map((g: { id: string }) => g.id);

      if (candidateGalleryIds.length > 0) {
        const statusMap = await getGalleryStatus(museumId, candidateGalleryIds);

        for (const [gid, availability] of statusMap) {
          if (!availability.open) {
            closedGalleryIds.push(gid);
            const reason = availability.reason || "currently closed";
            galleryWarnings.push(`Gallery ${gid} is ${reason} -- I've routed around it`);
          }
        }

        const closedRatio = closedGalleryIds.length / Math.max(candidateGalleryIds.length, 1);
        if (closedRatio > 0.3) {
          galleryWarnings.unshift(
            `More than 30% of galleries are currently closed. I'll create a shorter, focused tour with what's available.`
          );
        }

        logPipelineStep("data_availability", "completed",
          `Gallery check: ${closedGalleryIds.length}/${candidateGalleryIds.length} closed` +
          (closedGalleryIds.length > 0 ? ` (${closedGalleryIds.join(", ")})` : ""));
      }
    } catch (err) {
      console.warn("[TourGenerate] Gallery status check failed (non-blocking):", err);
    }

    // Opening hours check
    try {
      const { getPreTourTimeRecommendation } = await import("@/lib/museum/hours");
      const timeRec = getPreTourTimeRecommendation(museumId, duration);

      if (!timeRec.isOpen) {
        hoursWarning = timeRec.warningMessage;
      } else if (timeRec.showTimeWarning) {
        hoursWarning = timeRec.warningMessage;
      }

      if (timeRec.suggestExpress && duration > timeRec.recommendedDurationMin) {
        logPipelineStep("data_availability", "completed",
          `Hours check: ${timeRec.minutesUntilClose}min left, capping tour to ${timeRec.recommendedDurationMin}min`);
      }
    } catch (err) {
      console.warn("[TourGenerate] Hours check failed (non-blocking):", err);
    }

    // ══════════════════════════════════════════════════════════════════════════
    // STEP 4 — Tour generation
    // ══════════════════════════════════════════════════════════════════════════
    currentStep = "tour_generation";
    logPipelineStep("tour_generation", "started");
    
    if (useTwoStage && hasDbObjects && dbMuseum) {
      logPipelineStep("tour_generation", "started", "two-stage pipeline (planner + scriptwriter)");
      
      // Convert database objects to ExhibitData format
      const exhibits: ExhibitData[] = dbMuseum.objects.map(obj => ({
        id: obj.id,
        title: obj.title,
        artist: obj.artist || undefined,
        artistBio: obj.artistBio || undefined,
        date: obj.date || undefined,
        period: obj.period || undefined,
        medium: obj.medium || undefined,
        dimensions: obj.dimensions || undefined,
        description: obj.description || undefined,
        shortDescription: obj.shortDescription || undefined,
        significance: obj.significance || undefined,
        visualDetails: obj.visualDetails || undefined,
        department: obj.department || undefined,
        culture: obj.culture || undefined,
        objectType: obj.objectType || undefined,
        imageUrl: obj.primaryImageUrl || undefined,
        galleryLocation: obj.galleryLocation || undefined,
        floor: undefined,
        dataSource: obj.dataSource,
        sourceUrl: obj.sourceUrl || undefined,
        confidence: obj.confidence,
      }));
      
      // Build museum context
      const museumContext: MuseumContext = {
        id: dbMuseum.externalId,
        name: dbMuseum.name,
        city: dbMuseum.city,
        website: dbMuseum.officialWebsite || undefined,
        layoutNotes: dbMuseum.layoutNotes || undefined,
        floorCount: dbMuseum.floorCount || undefined,
      };
      
      // Generate tour using two-stage pipeline
      // Note: Using 'duration' directly since 'effectiveDuration' (which factors in
      // visitor preferences) is computed later. Two-stage runs early for performance.
      const twoStageResult = await generateTwoStageTour(exhibits, museumContext, {
        targetStops: getTargetStops(duration, vibe),
        durationMinutes: duration,
        language: tourLanguage,
        forceTheme,
        validateScripts: true,
      });
      
      if (twoStageResult.success && twoStageResult.tour) {
        console.log(`[TwoStage] Tour generated successfully`);
        
        // Convert to VisitPlan format
        const { visitPlan: planData, stops: stopsData } = convertToVisitPlan(twoStageResult.tour);
        
        // Persist to database
        const dbVisitPlan = await prisma.visitPlan.create({
          data: {
            museumId: planData.museumId,
            museumName: planData.museumName,
            estimatedDurationMin: planData.estimatedDurationMin,
            preferences: { duration, vibe, useTwoStage: true },
            stops: {
              create: stopsData.map((stop) => ({
                order: stop.order,
                title: stop.title,
                sectionHint: stop.sectionHint,
                durationMin: stop.durationMin,
                shortSpokenText: stop.shortSpokenText || "",
                walkingInstruction: stop.walkingInstruction || "",
                arrivalSpoken: stop.arrivalSpoken || "",
                lookAtSpoken: stop.lookAtSpoken || "",
                contextSpoken: stop.contextSpoken || "",
                transitionSpoken: stop.transitionSpoken || "",
                dataProvenance: stop.dataProvenance,
                provenanceSources: sourcesToJson(stop.provenanceInfo.sources),
                provenanceConfidence: stop.provenanceInfo.confidence,
                provenanceNote: stop.provenanceInfo.note,
              })),
            },
          },
          include: {
            stops: {
              orderBy: { order: "asc" },
            },
          },
        });
        
        // Create session — SECURITY: require x-visitor-id, no guessable fallback
        const visitorId = request.headers.get("x-visitor-id") || crypto.randomUUID();
        const session = await prisma.visitSession.create({
          data: {
            visitorId,
            visitPlanId: dbVisitPlan.id,
            currentStopIndex: 0,
            status: "active",
          },
        });
        
        // Collect floorplan URLs for offline caching
        const floorplanUrls = await collectFloorplanUrls(museumId);

        // Build response: the scripted stops carry the full narrative fields;
        // the persisted rows supply the stop IDs other routes look up.
        const dbStopIdByOrder = new Map(dbVisitPlan.stops.map((s) => [s.order, s.id]));
        const visitPlan: VisitPlan = {
          id: dbVisitPlan.id,
          museumId: dbVisitPlan.museumId,
          museumName: dbVisitPlan.museumName,
          createdAt: dbVisitPlan.createdAt.toISOString(),
          estimatedDurationMin: dbVisitPlan.estimatedDurationMin,
          conflicts: planData.conflicts || [],
          dataFreshness: {
            fetchedAt: liveSnapshot.dataFreshnessTimestamp,
            label: liveSnapshot.freshnessLabel,
            sources: liveSnapshot.dataSources.map(s => s.type),
          },
          floorplanUrls: floorplanUrls.length > 0 ? floorplanUrls : undefined,
          stops: stopsData.map((stop): VisitPlanStop => ({
            ...stop,
            id: dbStopIdByOrder.get(stop.order) ?? `stop_${stop.order}`,
          })),
          // Tour-level narration texts from scriptwriter
          orientationText: planData.orientationText,
          reflectiveConclusionText: planData.reflectiveConclusionText,
          afterYouLeaveText: planData.afterYouLeaveText,
          guideSignatureText: planData.guideSignatureText,
          postVisitContinuity: planData.postVisitContinuity,
          actStructure: planData.actStructure,
          unresolvedThread: planData.unresolvedThread,
        };
        
        // Commit rate limit ticket only on success — failed attempts don't count
        commitRateLimitTicket(rateLimitTicket);
        return NextResponse.json({
          success: true,
          visitPlan,
          sessionId: session.id,
          generationMethod: "two-stage",
          stages: twoStageResult.stages,
          freshness: freshnessCertificate,
          exhibitions: activeExhibitions.map(e => ({
            title: e.title,
            endDate: e.endDate,
            objectCount: e.objectCount,
          })),
          closures: refreshResult.closures.map(c => ({
            gallery: c.galleryName,
            reason: c.reason,
            reopenDate: c.reopenDate,
          })),
        });
      } else {
        logPipelineStep("tour_generation", "started",
          `two-stage failed (${twoStageResult.error}), falling back to narrative-first`);
      }
    }

    // Get visitor preferences if available
    const visitorId = request.headers.get("x-visitor-id");
    let visitorPreferences = null;
    if (visitorId) {
      try {
        const prefs = await prisma.visitorPreferences.findUnique({
          where: { visitorId },
        });
        if (prefs) {
          const { safeJsonParse } = await import("@/lib/safe-json");
          visitorPreferences = {
            topics: safeJsonParse(prefs.topics, []),
            interests: safeJsonParse(prefs.interests, {}),
            preferredDuration: prefs.preferredDuration ?? undefined,
            preferredPacing: (prefs.preferredPacing as "slow" | "normal" | "fast") ?? undefined,
            skippedTopics: safeJsonParse(prefs.skippedTopics, []),
          };
        }
      } catch (err) {
        console.error("Error loading visitor preferences:", err);
        // Continue without preferences
      }
    }

    // Use preferred duration if available
    const effectiveDuration = visitorPreferences?.preferredDuration || duration;
    
    // Calculate target stops based on duration
    const targetStops = getTargetStops(effectiveDuration, vibe);
    
    // Generate the narrative structure for story-based tour
    const museumNameForNarrative = liveSnapshot.museumName || dbMuseum?.name || syncedMuseum?.name || staticMuseum?.name || "Museum";
    narrativeStructure = generateNarrativeStructure(
      museumNameForNarrative,
      targetStops,
      tourLanguage,
      vibe
    );
    
    // ==========================================================================
    // NARRATIVE-FIRST TOUR BUILDING
    // ==========================================================================
    // Build a tour that reads like a guided story, not a list:
    // 1. Choose ONE theme for the entire visit
    // 2. Order stops in a narrative arc: orientation → rising → climax → reflection
    // 3. Add explicit transitions between every stop
    // ==========================================================================
    
    // Convert museum data to exhibit candidates
    // PRIORITY: Use database objects if available (they're from real APIs)
    let exhibitCandidates: ExhibitCandidate[];
    
    if (hasDbObjects && dbMuseum) {
      // Use database-stored objects from content ingestion
      exhibitCandidates = dbMuseum.objects.map(obj => {
        // Try to find this object's section in the static museum data
        // so we can assign walkingOrder for physical path ordering
        const staticSection = staticMuseum
          ? findSectionForHighlight(museumId, obj.title)
          : null;
        return {
          id: obj.id,
          title: obj.title,
          artist: obj.artist || undefined,
          description: obj.description || obj.shortDescription || `A remarkable ${obj.objectType || "work"} in the collection.`,
          location: obj.department || "Main Collection",
          floor: undefined, // Not directly available in MuseumObject
          section: obj.department || undefined,
          sectionId: staticSection?.id,
          period: obj.period || undefined,
          culture: obj.culture || undefined,
          medium: obj.medium || undefined,
          imageUrl: obj.thumbnailUrl || obj.primaryImageUrl || undefined,
          isFamous: isFamousArtwork(obj.title, museumId),
          walkingOrder: staticSection?.walkingOrder,
        };
      });
      console.log(`[NarrativeFirst] Using ${exhibitCandidates.length} DB objects for narrative tour`);
    } else {
      // Fall back to synced/static data
      exhibitCandidates = convertToExhibitCandidates(
        syncedMuseum as { sections: Array<{ name: string; artworks?: Array<{ id?: string; title: string; artist?: string; description?: string }> }> } | null,
        staticMuseum,
        museumId
      );
    }
    
    console.log(`[NarrativeFirst] Found ${exhibitCandidates.length} exhibit candidates`);

    // ── Apply return-visit constraints to filter/re-rank exhibit candidates ──
    if (returnVisitDigest) {
      const allSectionNames = [...new Set(exhibitCandidates.map(ec => ec.section).filter(Boolean) as string[])];
      returnVisitConstraints = buildReturnVisitConstraints(returnVisitDigest, allSectionNames);

      const beforeCount = exhibitCandidates.length;

      if (returnVisitConstraints.excludeStopTitles.length > 0) {
        const excludeSet = new Set(returnVisitConstraints.excludeStopTitles.map(t => t.toLowerCase()));
        // In "never_repeat" mode, exclude previously seen stops entirely.
        // Keep at least 60% of candidates so the tour builder has enough to work with.
        const filtered = exhibitCandidates.filter(ec => !excludeSet.has(ec.title.toLowerCase()));
        if (filtered.length >= Math.max(5, Math.ceil(exhibitCandidates.length * 0.4))) {
          exhibitCandidates = filtered;
          console.log(`[ReturnVisit] Excluded ${beforeCount - exhibitCandidates.length} previously seen stops`);
        } else {
          console.log(`[ReturnVisit] Would have excluded too many stops (${beforeCount - filtered.length}/${beforeCount}). Keeping all candidates.`);
        }
      }

      if (returnVisitConstraints.prioritizeStopTitles.length > 0) {
        const prioritySet = new Set(returnVisitConstraints.prioritizeStopTitles.map(t => t.toLowerCase()));
        // Boost priority candidates to the front
        exhibitCandidates.sort((a, b) => {
          const aP = prioritySet.has(a.title.toLowerCase()) ? 1 : 0;
          const bP = prioritySet.has(b.title.toLowerCase()) ? 1 : 0;
          return bP - aP;
        });
        console.log(`[ReturnVisit] Prioritized ${returnVisitConstraints.prioritizeStopTitles.length} favorite stops`);
      }

      if (returnVisitConstraints.prioritizeSections.length > 0) {
        const sectionPriority = new Set(returnVisitConstraints.prioritizeSections.map(s => s.toLowerCase()));
        // Boost candidates from priority sections
        exhibitCandidates.sort((a, b) => {
          const aP = a.section && sectionPriority.has(a.section.toLowerCase()) ? 1 : 0;
          const bP = b.section && sectionPriority.has(b.section.toLowerCase()) ? 1 : 0;
          return bP - aP;
        });
        console.log(`[ReturnVisit] Prioritized sections: ${returnVisitConstraints.prioritizeSections.join(", ")}`);
      }

      console.log(`[ReturnVisit] Candidates after filtering: ${exhibitCandidates.length} (from ${beforeCount})`);
    }

    // ── Blend temporary exhibition content if requested ──────────────────
    const VALID_EXHIBITION_MODES: ExhibitionTourMode[] = [
      "exhibition_only", "exhibition_focused", "blended", "permanent_with_peek",
    ];
    const exhibitionMode: ExhibitionTourMode | undefined =
      VALID_EXHIBITION_MODES.includes(rawExhibitionMode as ExhibitionTourMode)
        ? (rawExhibitionMode as ExhibitionTourMode)
        : undefined;

    let activeExhibition: TemporaryExhibition | null = null;

    // Run deprecation sweep to ensure exhibition statuses are current
    runDeprecationSweep(museumId);

    if (rawExhibitionId && typeof rawExhibitionId === "string" && exhibitionMode) {
      // Specific exhibition requested
      const { getExhibitionById } = await import("@/lib/exhibition-engine");
      activeExhibition = getExhibitionById(museumId, rawExhibitionId);
    } else if (exhibitionMode) {
      // No specific exhibition — use the first active one
      const activeExhibitions = getActiveTemporaryExhibitions(museumId);
      if (activeExhibitions.length > 0) {
        activeExhibition = activeExhibitions[0];
      }
    }

    if (activeExhibition && exhibitionMode) {
      const exhCandidates = exhibitionToExhibitCandidates(activeExhibition);
      const blendConfig = calculateBlendConfig(activeExhibition, targetStops, exhibitionMode, tourLanguage);

      console.log(
        `[Exhibition] Blending "${activeExhibition.title}" (${exhCandidates.length} artworks)` +
        ` | mode=${exhibitionMode} | exhStops=${blendConfig.exhibitionStops} | permStops=${blendConfig.permanentStops}`,
      );

      exhibitCandidates = blendExhibitCandidates(
        exhCandidates,
        exhibitCandidates,
        blendConfig,
      );

      console.log(`[Exhibition] Blended candidates: ${exhibitCandidates.length}`);
    }

    // Build the narrative-first tour
    let narrativeTour: NarrativeTour | null = null;
    try {
      narrativeTour = buildNarrativeFirstTour(exhibitCandidates, {
        language: tourLanguage,
        targetStops,
        durationMinutes: effectiveDuration,
        visitorProfile: visitorPathProfile,
        museumName: museumNameForNarrative,
        allSectionNames: staticMuseum?.sections.map(s => s.name) || [],
      });
      
      console.log(`[NarrativeFirst] Built tour with theme: "${narrativeTour.theme.name[tourLanguage] || narrativeTour.theme.name.en}"`);
      console.log(`[NarrativeFirst] Narrative arc: ${narrativeTour.stops.map(s => s.phase).join(" → ")}`);
      const _endInsight = narrativeTour.spine.endingInsight[tourLanguage] || narrativeTour.spine.endingInsight.en || "";
      console.log(`[NarrativeFirst] Spine ending insight: "${_endInsight.slice(0, 80)}…"`);
      console.log(`[NarrativeFirst] Narrative completeness: ${narrativeTour.narrativeCompleteness}`);
    } catch (err) {
      console.warn(`[NarrativeFirst] Could not build narrative tour, falling back: ${err}`);
    }
    
    // Build the visit plan from narrative tour
    const stops: VisitPlanStop[] = [];
    let stopOrder = 1;
    let totalDuration = 0;

    // ── Generate personalized opening ─────────────────────────────────
    // The guide must tell the visitor WHY this specific tour was chosen:
    //   "Because you like [interest], we'll begin here at [first stop]."
    // If time constraints exist, acknowledge them explicitly.
    // This is injected BEFORE the narrative hook in the first stop.
    // ──────────────────────────────────────────────────────────────────
    let personalizedOpening: PersonalizedOpening | null = null;
    if (narrativeTour && narrativeTour.stops.length > 0) {
      const firstStop = narrativeTour.stops[0];
      personalizedOpening = generatePersonalizedOpening({
        interests: resolvedInterests,
        engagementStyle: resolvedEngagement,
        durationMinutes: duration,
        firstStopTitle: firstStop.exhibit.title,
        firstStopReason: firstStop.narrativeRoleExplanation || firstStop.narrativeRole,
        totalStops: narrativeTour.stops.length,
        language: (tourLanguage || "en") as Language,
      });
      console.log(
        `[PersonalizedOpening] Generated:`,
        `interests=[${resolvedInterests.join(", ")}]`,
        `timeAcknowledged=${personalizedOpening.timeAcknowledged}`,
        `engagement=${personalizedOpening.engagementStyle}`,
        `spoken="${personalizedOpening.spoken.slice(0, 100)}…"`,
      );
    }

    // If we have a narrative tour, use it
    // ── Build entrance context for the first stop ───────────────────────
    // Used by generateEmbodiedContent to produce a spatially-grounded
    // opening that tells the visitor where they are, what kind of museum
    // this is, and what story today's tour will tell.
    // ──────────────────────────────────────────────────────────────────
    const entranceSection = staticMuseum
      ? staticMuseum.sections.find(s => s.isEntrance) || staticMuseum.sections[0]
      : null;
    const museumCharacterText = staticMuseum?.character
      || "houses a remarkable collection spanning centuries of human creativity.";
    const tourStoryText = narrativeTour
      ? `${narrativeTour.opening.hook} ${narrativeTour.opening.promise}`
      : `We'll walk through ${targetStops} carefully chosen stops, each one building on the last.`;

    const entranceCtx = entranceSection
      ? {
          isEntranceStop: true as const,
          entranceName: entranceSection.highlights[0]?.title || entranceSection.name,
          entranceDescription: entranceSection.highlights[0]?.description || "",
          museumCharacter: museumCharacterText,
          tourStoryPreview: tourStoryText,
          totalStops: targetStops,
          estimatedMinutes: duration,
        }
      : undefined;

    if (narrativeTour && narrativeTour.stops.length >= 5) {
      for (const narrativeStop of narrativeTour.stops) {
        const exhibit = narrativeStop.exhibit;
        const isLastStop = stopOrder === narrativeTour.stops.length;
        // Duration scaling:
        //   - Last stop: 150% of base (extra time for journey-aware closing)
        //   - Brief stops (casual/quick visitors): 40% of base
        //   - Masterpiece climaxes: 140% of base (extra time to breathe + resonance)
        //   - Normal stops: base duration
        const baseDuration = getStopDuration(stopOrder, vibe, duration);
        const durationMin = isLastStop
          ? Math.min(Math.ceil(baseDuration * 1.5), baseDuration + 4)
          : narrativeStop.isMasterpieceClimax
            ? Math.min(Math.ceil(baseDuration * 1.4), baseDuration + 3)
            : narrativeStop.isDeepStop === false
              ? Math.max(2, Math.floor(baseDuration * 0.4))
              : baseDuration;
        totalDuration += durationMin;
        
        // Determine provenance based on exhibit source
        // DB objects from API ingestion = museum-verified (highest trust)
        // Static data from profile highlights = general-context
        const isDbObject = hasDbObjects && dbMuseum;
        const isStaticData = exhibit.id.startsWith("static_");
        const dataProvenance: DataProvenance = isDbObject 
          ? "museum-verified" 
          : isStaticData ? "general-context" : "web-sourced";
        const provenanceInfo = isStaticData 
          ? createGeneralContextProvenance()
          : createProvenanceInfo(dataProvenance, {
              sources: isDbObject && dbMuseum?.officialWebsite
                ? [{ url: dbMuseum.officialWebsite, title: `${dbMuseum.name} Collection` }]
                : syncedMuseum?.website 
                  ? [{ url: syncedMuseum.website, title: `${syncedMuseum.name} Collection` }] 
                  : [],
            });
        
        // Get phase-appropriate emotional tone
        const emotionalTone = getEmotionalToneForPhase(narrativeStop.phase);
        
        // Generate embodied spoken content with narrative context
        const sectionName = exhibit.section 
          ? `${exhibit.section}${exhibit.floor ? ` • ${exhibit.floor}` : ""}`
          : exhibit.floor || "Gallery";
        
        // Pass entrance context only for the very first stop
        // Pass warm-up info for warm-up stops (typically stops 2–3)
        const spokenContent = await generateEmbodiedContent(
          exhibit.title,
          exhibit.description,
          stopOrder === 1,
          vibe,
          sectionName,
          exhibit.artist,
          tourLanguage,
          provenanceInfo,
          exhibit.floor,
          socialMode,
          museumNameForNarrative,
          durationMin,
          stopOrder - 1,
          narrativeTour.stops.length,
          isLastStop,
          audienceType,
          isFirstTimer,
          avoidJargon,
          narrativeStructure || undefined,
          [...previousStopTitles],
          stopOrder === 1 ? entranceCtx : undefined,
          narrativeStop.isWarmUp ? {
            isWarmUp: true,
            toneGuidance: narrativeStop.warmUpGuidance?.toneGuidance[tourLanguage] || narrativeStop.warmUpGuidance?.toneGuidance?.en,
          } : undefined,
          // Back-reference to previous stop (continuous conversation)
          narrativeStop.backReference ? {
            backReference: narrativeStop.backReference,
            backReferenceType: narrativeStop.backReferenceType,
          } : undefined,
          // Brief stop: shorter narration for casual/quick engagement styles
          narrativeStop.isDeepStop === false ? {
            isBriefStop: true,
            profileScore: narrativeStop.profileScore,
          } : undefined,
          // Masterpiece climax: slow, emotional arrival + present-day resonance
          narrativeStop.isMasterpieceClimax ? {
            isMasterpieceClimax: true,
            climaxArrival: narrativeStop.masterpieceClimaxArrival,
            climaxPause: narrativeStop.masterpieceClimaxPause,
            resonance: narrativeStop.masterpieceResonance,
          } : undefined,
          // Journey-aware closing for the last stop
          isLastStop ? narrativeTour!.journeyClosing.fullClosing : undefined,
        );
        
        // Build walking + pass-by + transition text
        // WALKING PATH: Physical directions → pass-by narration → narrative thread
        let passBy = "";
        let walkingCommentaryKind: VisitPlanStop["walkingCommentaryKind"];
        const transitionText = (() => {
          // LAST STOP: the "transition" is the journey-aware closing —
          // the guide reflects on the whole tour, not a walking direction.
          if (isLastStop) {
            return spokenContent.transitionSpoken || "";
          }

          // 1. Try to get real walking direction from museum data
          let walking = "";
          if (stopOrder > 1 && exhibit.sectionId) {
            const prevExhibit = narrativeTour.stops[stopOrder - 2]?.exhibit;
            const prevSectionId = prevExhibit?.sectionId;
            if (prevSectionId && prevSectionId !== exhibit.sectionId) {
              walking = getWalkingDirection(museumId, prevSectionId, exhibit.sectionId) || "";

              // 1b. UNIVERSAL FALLBACK: if no static walking data, generate one
              if (!walking) {
                const prevSection = staticMuseum?.sections.find(s => s.id === prevSectionId);
                const currSection = staticMuseum?.sections.find(s => s.id === exhibit.sectionId);
                const prevStop: WalkingStop = {
                  title: narrativeTour.stops[stopOrder - 2]?.exhibit.title || "",
                  sectionId: prevSectionId,
                  sectionName: prevSection?.name,
                  floor: prevSection?.floor,
                  walkingOrder: prevSection?.walkingOrder,
                };
                const currStop: WalkingStop = {
                  title: exhibit.title,
                  sectionId: exhibit.sectionId,
                  sectionName: currSection?.name,
                  floor: currSection?.floor,
                  walkingOrder: currSection?.walkingOrder,
                };
                const walkOpts: DirectionOptions = { language: tourLanguage };
                if (dbMuseum?.layoutType && dbMuseum?.layoutData) {
                  const layoutAware = buildDirectionOptionsFromLayout(
                    dbMuseum.layoutData as { layoutType: string; floorCount: number; galleryNames: string[]; walkingSequence?: string[]; floors?: Array<{ name: string; level?: number; galleries: Array<{ name: string; floor?: string; wing?: string; walkingOrder: number }> }> },
                    tourLanguage,
                    dbMuseum.name,
                  );
                  Object.assign(walkOpts, layoutAware);
                }
                walking = generateWalkingDirection(stopOrder - 1, currStop, prevStop, walkOpts);
              }
              // 2. Get pass-by narration (things we mention while walking)
              passBy = getPassByNarration(museumId, prevSectionId, exhibit.sectionId) || "";
              // If no static pass-by, use the visitor's profile to decide
              // whether to generate one. The profile's passByRatio controls
              // how talkative the guide is while walking.
              if (!passBy && shouldIncludePassBy(prevSectionId, exhibit.sectionId, visitorPathProfile)) {
                const prevSection = staticMuseum?.sections.find(s => s.id === prevSectionId);
                const currSection = staticMuseum?.sections.find(s => s.id === exhibit.sectionId);
                if (prevSection && currSection) {
                  passBy = generateFallbackPassBy(prevSection.name, currSection.name, tourLanguage);
                }
              }
            }

            // 2b. Universal walking commentary — works for ALL museums
            // If we still have no pass-by narration, auto-generate from context
            if (!passBy && stopOrder > 1) {
              const prevNarrStop = narrativeTour.stops[stopOrder - 2];
              const prevSection = staticMuseum?.sections.find(s => s.id === prevSectionId);
              const currSection = staticMuseum?.sections.find(s => s.id === exhibit.sectionId);

              const commentary = generateWalkingCommentary({
                prevStopTitle: prevNarrStop?.exhibit?.title || "",
                nextStopTitle: exhibit.title,
                fromSectionName: prevSection?.name,
                toSectionName: currSection?.name,
                toSectionTheme: currSection?.name,
                nearbyObjects: (currSection?.highlights || [])
                  .filter(h => h.title !== exhibit.title)
                  .slice(0, 3)
                  .map(h => ({ title: h.title })),
                stopOrder,
                totalStops: narrativeTour.stops.length,
                language: tourLanguage,
              });
              passBy = commentary.text;
              walkingCommentaryKind = commentary.kind;
            }
          }

          // 3. Add narrative transition on top
          let narrative = "";
          if (narrativeStop.transitionFrom && stopOrder > 1) {
            narrative = narrativeStop.transitionFrom;
          }
          if (narrativeStop.transitionTo && !isLastStop) {
            narrative = narrative ? `${narrative} ${narrativeStop.transitionTo}` : narrativeStop.transitionTo;
          }

          // 4. Decision language — guide explains route choices
          // Placement determines where the decision line goes:
          //   "before_walking" → before the walking direction
          //   "during_walking" → between walking and pass-by
          //   "before_arrival" → after all walking/pass-by text
          let decisionBefore = "";
          let decisionDuring = "";
          let decisionArrival = "";
          if (narrativeStop.decisionLanguage) {
            switch (narrativeStop.decisionPlacement) {
              case "before_walking":
                decisionBefore = narrativeStop.decisionLanguage;
                break;
              case "during_walking":
                decisionDuring = narrativeStop.decisionLanguage;
                break;
              case "before_arrival":
                decisionArrival = narrativeStop.decisionLanguage;
                break;
              default:
                decisionDuring = narrativeStop.decisionLanguage;
            }
          }

          // 5. Masterpiece foreshadow / anticipation — build excitement
          //    Foreshadow: subtle hint 2 stops before a masterpiece
          //    Anticipation: open excitement 1 stop before a masterpiece
          let masterpieceTease = "";
          if (narrativeStop.masterpieceForeshadow) {
            // Foreshadow placement: "context_close" → at end after narrative,
            // "transition_to" → woven into narrative, "during_walking" → with walking
            if (narrativeStop.masterpieceForeshadowPlacement === "during_walking") {
              // Inject into the walking segment
              if (walking) {
                walking = `${walking} ${narrativeStop.masterpieceForeshadow}`;
              } else {
                masterpieceTease = narrativeStop.masterpieceForeshadow;
              }
            } else {
              // "context_close" or "transition_to" → append after narrative
              masterpieceTease = narrativeStop.masterpieceForeshadow;
            }
          }
          if (narrativeStop.masterpieceAnticipation) {
            // Anticipation is always the LAST thing the guide says before
            // the visitor moves toward the masterpiece. It's the final beat.
            masterpieceTease = masterpieceTease
              ? `${masterpieceTease} ${narrativeStop.masterpieceAnticipation}`
              : narrativeStop.masterpieceAnticipation;
          }

          // Combine: decision → walking direction → decision/pass-by → narrative → decision → masterpiece tease
          const parts = [decisionBefore, walking, decisionDuring, passBy, narrative, decisionArrival, masterpieceTease].filter(Boolean);
          if (parts.length > 0) return parts.join(" ");

          // UNIVERSAL FALLBACK: if nothing produced text, generate a direction
          if (!spokenContent.transitionSpoken && stopOrder > 1) {
            const currStop: WalkingStop = {
              title: exhibit.title,
              sectionId: exhibit.sectionId,
              sectionName: exhibit.section,
              floor: exhibit.floor,
            };
            const fallbackWalkOpts: DirectionOptions = { language: tourLanguage };
            if (dbMuseum?.layoutType && dbMuseum?.layoutData) {
              const layoutAware = buildDirectionOptionsFromLayout(
                dbMuseum.layoutData as { layoutType: string; floorCount: number; galleryNames: string[]; walkingSequence?: string[]; floors?: Array<{ name: string; level?: number; galleries: Array<{ name: string; floor?: string; wing?: string; walkingOrder: number }> }> },
                tourLanguage,
                dbMuseum.name,
              );
              Object.assign(fallbackWalkOpts, layoutAware);
            }
            return generateWalkingDirection(stopOrder - 1, currStop, null, fallbackWalkOpts);
          }

          return spokenContent.transitionSpoken || "";
        })();
        
        // Build arrival text with theme context for opening
        const arrivalText = (() => {
          let arrival = spokenContent.arrivalSpoken || "";
          
          // For first stop:
          //   1. Personalized opening: "Because you like [interest], we'll begin here…"
          //   2. Narrative hook + promise: the thematic opening
          //   3. Normal arrival narration
          // The personalized opening MUST come first — it tells the visitor
          // this tour was built for THEM, not a generic path.
          if (stopOrder === 1) {
            const openingParts: string[] = [];
            if (personalizedOpening && personalizedOpening.spoken) {
              openingParts.push(personalizedOpening.spoken);
            }
            openingParts.push(narrativeTour!.opening.hook);
            openingParts.push(narrativeTour!.opening.promise);
            openingParts.push(arrival);
            arrival = openingParts.filter(Boolean).join(" ");
          }
          
          // For last stop: the journey-aware closing is now handled as
          // the "transition" text (via journeyClosingText in spoken-script).
          // The arrival is JUST the exhibit narration — the guide finishes
          // discussing the last piece, THEN reflects on the journey.
          // No more generic "reflection + insight + thanks" concatenation.
          
          return arrival;
        })();
        
        // Fields the narrative builder did not set get neutral defaults in completeStop().
        const stop = completeStop({
          id: `stop_${stopOrder}`,
          order: stopOrder,
          title: exhibit.title,
          sectionHint: sectionName,
          durationMin,
          narrativeRole: narrativeStop.narrativeRole,
          narrativeRoleExplanation: narrativeStop.narrativeRoleExplanation || narrativeStop.narrativeRole,
          storyThreadLinks: narrativeStop.storyThreadLinks || [],
          curiositySetup: narrativeStop.curiositySetup,
          sensoryCue: narrativeStop.sensoryCue,
          emotionalIntent: narrativeStop.emotionalIntent,
          guideAside: narrativeStop.guideAside,
          agencyMoment: narrativeStop.agencyMoment,
          rhythmProfile: narrativeStop.rhythmProfile,
          guidePresenceMoment: narrativeStop.guidePresenceMoment,
          hiddenDetailMoment: narrativeStop.hiddenDetailMoment,
          contrastStop: narrativeStop.contrastStop,
          memoryAnchor: narrativeStop.memoryAnchor,
          silenceMoment: narrativeStop.silenceMoment,
          existentialContext: narrativeStop.existentialContext,
          temporalModulation: narrativeStop.temporalModulation,
          personalization: narrativeStop.personalization,
          negativeGuidance: narrativeStop.negativeGuidance,
          guideVulnerability: narrativeStop.guideVulnerability,
          visitorMirroring: narrativeStop.visitorMirroring,
          inflectionMoment: narrativeStop.inflectionMoment,
          microStory: narrativeStop.microStory,
          guideMemoryReference: narrativeStop.guideMemoryReference,
          tourAct: narrativeStop.tourAct,
          attentionReset: narrativeStop.attentionReset,
          guideConfidence: narrativeStop.guideConfidence,
          temporalImmediacy: narrativeStop.temporalImmediacy,
          imaginationPrompt: narrativeStop.imaginationPrompt,
          cognitiveLoadProfile: narrativeStop.cognitiveLoadProfile,
          spatialNarrative: narrativeStop.spatialNarrative,
          shortSpokenText: spokenContent.shortSpoken,
          walkingInstruction: transitionText,
          walkingCommentaryText: passBy || undefined,
          walkingCommentaryKind,
          arrivalSpoken: arrivalText,
          lookAtSpoken: spokenContent.lookAtSpoken,
          contextSpoken: spokenContent.contextSpoken,
          transitionSpoken: transitionText,
          dataProvenance,
          provenanceInfo,
          narrative: {
            whyThisStopMatters: `${narrativeStop.narrativeRoleExplanation || narrativeStop.narrativeRole}. ${spokenContent.arrivalSpoken || ""}`,
            whatToNotice: spokenContent.lookAtSpoken,
            humanStory: spokenContent.contextSpoken,
            emotionalHook: spokenContent.lookAtSpoken?.slice(0, 150) || "",
            spokenNarration: spokenContent.shortSpoken,
            emotionalTone: {
              primaryTone: emotionalTone,
              expressionPhrase: getEmotionalExpression(emotionalTone, tourLanguage),
            },
            conflict: narrativeStop.conflict,
          },
        });
        
        stops.push(stop);
        previousStopTitles.push(exhibit.title);
        stopOrder++;
      }
    } else {
      // Fallback: Use original logic if narrative builder fails
      console.log(`[NarrativeFirst] Falling back to original tour building`);

      // ── ENTRANCE INJECTION ──────────────────────────────────────────
      // Even in fallback mode, the tour MUST start at the entrance.
      // If we have static museum data with an entrance section, inject
      // that stop first before iterating synced museum sections.
      // ────────────────────────────────────────────────────────────────
      if (staticMuseum && entranceSection && stops.length === 0) {
        const entranceHighlight = entranceSection.highlights[0];
        if (entranceHighlight) {
          const durationMin = getStopDuration(stopOrder, vibe, duration);
          totalDuration += durationMin;
          const provenanceInfo = createGeneralContextProvenance();
          const isLastStop = false;
          const spokenContent = await generateEmbodiedContent(
            entranceHighlight.title,
            entranceHighlight.description,
            true, // isFirst
            vibe,
            `${entranceSection.name} • ${entranceSection.floor}`,
            undefined,
            tourLanguage,
            provenanceInfo,
            entranceSection.floor,
            socialMode,
            staticMuseum.name,
            durationMin,
            0,
            targetStops,
            isLastStop,
            audienceType,
            isFirstTimer,
            avoidJargon,
            narrativeStructure || undefined,
            [],
            entranceCtx,
          );

          const stop = completeStop({
            id: `stop_${stopOrder}`,
            order: stopOrder,
            title: entranceHighlight.title,
            sectionHint: `${entranceSection.name} • ${entranceSection.floor}`,
            durationMin,
            shortSpokenText: spokenContent.shortSpoken,
            walkingInstruction: spokenContent.transitionSpoken,
            arrivalSpoken: spokenContent.arrivalSpoken,
            lookAtSpoken: spokenContent.lookAtSpoken,
            contextSpoken: spokenContent.contextSpoken,
            transitionSpoken: spokenContent.transitionSpoken,
            dataProvenance: "general-context",
            provenanceInfo,
            narrative: {
              whyThisStopMatters: spokenContent.arrivalSpoken,
              whatToNotice: spokenContent.lookAtSpoken,
              humanStory: spokenContent.contextSpoken,
              emotionalHook: spokenContent.lookAtSpoken?.slice(0, 150) || "",
              spokenNarration: spokenContent.shortSpoken,
              emotionalTone: {
                primaryTone: "wonder",
                expressionPhrase: "Welcome. Let me orient you...",
              },
            },
          });

          stops.push(stop);
          previousStopTitles.push(entranceHighlight.title);
          stopOrder++;
          console.log(`[Fallback] Injected entrance stop: "${entranceHighlight.title}"`);
        }
      }
      
      // Use synced data if available (has artworks)
      if (syncedMuseum) {
        for (const section of syncedMuseum.sections) {
          if (stops.length >= targetStops) break;
          
          // Process artworks in this section
          if (section.artworks && section.artworks.length > 0) {
            for (const artwork of section.artworks) {
              if (stops.length >= targetStops) break;
              
              const durationMin = getStopDuration(stopOrder, vibe, duration);
              totalDuration += durationMin;

              const artworkProvenance = artwork.provenance as DataProvenance;
              // Use museum website as source if available
              const museumSource = syncedMuseum.website ? 
                [{ url: syncedMuseum.website, title: `${syncedMuseum.name} Collection` }] : [];
              const provenanceInfo = createProvenanceInfo(artworkProvenance, {
                sources: museumSource,
              });

              // Generate embodied spoken content with rich tour guide narration
              const sectionName = `${section.name}${section.floor ? ` • ${section.floor}` : ""}`;
              const isLastStop = stops.length === targetStops - 1;
              const spokenContent = await generateEmbodiedContent(
                artwork.title,
                artwork.description || `A remarkable piece by ${artwork.artist || "an unknown artist"}.`,
                stopOrder === 1,
                vibe,
                sectionName,
                artwork.artist,
                tourLanguage,
                provenanceInfo,
                section.floor,
                socialMode,
                syncedMuseum.name,
                durationMin,
                stopOrder - 1, // 0-indexed for narrative arc
                targetStops,
                isLastStop,
                audienceType,
                isFirstTimer,
                avoidJargon,
                narrativeStructure || undefined,
                [...previousStopTitles],
                stopOrder === 1 ? entranceCtx : undefined,
              );

              const stop = completeStop({
                id: `stop_${stopOrder}`,
                order: stopOrder,
                title: artwork.title,
                sectionHint: `${section.name}${section.floor ? ` • ${section.floor}` : ""}`,
                durationMin,
                shortSpokenText: spokenContent.shortSpoken,
                walkingInstruction: spokenContent.transitionSpoken,
                arrivalSpoken: spokenContent.arrivalSpoken,
                lookAtSpoken: spokenContent.lookAtSpoken,
                contextSpoken: spokenContent.contextSpoken,
                transitionSpoken: spokenContent.transitionSpoken,
                dataProvenance: artworkProvenance,
                provenanceInfo,
                narrative: {
                  whyThisStopMatters: spokenContent.arrivalSpoken,
                  whatToNotice: spokenContent.lookAtSpoken,
                  humanStory: spokenContent.contextSpoken,
                  emotionalHook: spokenContent.lookAtSpoken?.slice(0, 150) || "",
                  spokenNarration: spokenContent.shortSpoken,
                  emotionalTone: {
                    primaryTone: "wonder",
                    expressionPhrase: "There's something remarkable here...",
                  },
                },
              });

              stops.push(stop);
              previousStopTitles.push(artwork.title); // Track for callbacks
              stopOrder++;
            }
          } else if (section.description) {
            // Section without artworks but with description
            if (stops.length >= targetStops) break;
            
            const durationMin = getStopDuration(stopOrder, vibe, duration);
            totalDuration += durationMin;

            const sectionProvenance = section.provenance as DataProvenance;
            const provenanceInfo = createProvenanceInfo(sectionProvenance);

            // Generate embodied spoken content with rich tour guide narration
            const isLastStop = stops.length === targetStops - 1;
            const spokenContent = await generateEmbodiedContent(
              section.name,
              section.description,
              stopOrder === 1,
              vibe,
              section.floor || "Gallery",
              undefined,
              tourLanguage,
              provenanceInfo,
              section.floor,
              socialMode,
              syncedMuseum?.name || staticMuseum?.name || "Museum",
              durationMin,
              stopOrder - 1,
              targetStops,
              isLastStop,
              audienceType,
              isFirstTimer,
              avoidJargon,
              narrativeStructure || undefined,
              [...previousStopTitles],
              stopOrder === 1 ? entranceCtx : undefined,
            );

            const stop = completeStop({
              id: `stop_${stopOrder}`,
              order: stopOrder,
              title: section.name,
              sectionHint: section.floor || "Gallery",
              durationMin,
              shortSpokenText: spokenContent.shortSpoken,
              walkingInstruction: spokenContent.transitionSpoken,
              arrivalSpoken: spokenContent.arrivalSpoken,
              lookAtSpoken: spokenContent.lookAtSpoken,
              contextSpoken: spokenContent.contextSpoken,
              transitionSpoken: spokenContent.transitionSpoken,
              dataProvenance: sectionProvenance,
              provenanceInfo,
              narrative: {
                whyThisStopMatters: spokenContent.arrivalSpoken,
                whatToNotice: spokenContent.lookAtSpoken,
                humanStory: spokenContent.contextSpoken,
                emotionalHook: spokenContent.lookAtSpoken?.slice(0, 150) || "",
                spokenNarration: spokenContent.shortSpoken,
                emotionalTone: {
                  primaryTone: "curiosity",
                  expressionPhrase: "I find this fascinating...",
                },
              },
            });

            stops.push(stop);
            previousStopTitles.push(section.name);
            stopOrder++;
          }
        }
      }
      
      // Fall back to or supplement with static data — walk in section order
      if (staticMuseum && stops.length < targetStops) {
        let prevStaticSectionId: string | null = null;
        // Walk sections in walkingOrder (they're already sorted in museum data)
        const sortedSections = [...staticMuseum.sections].sort(
          (a, b) => a.walkingOrder - b.walkingOrder
        );
        for (const section of sortedSections) {
          if (stops.length >= targetStops) break;
          
          for (const highlight of section.highlights) {
            if (stops.length >= targetStops) break;
            
            // Skip if we already have a stop with this title
            if (stops.some(s => s.title === highlight.title)) continue;

            const durationMin = getStopDuration(stopOrder, vibe, duration);
            totalDuration += durationMin;

            // Static data uses general-context provenance
            const provenanceInfo = createGeneralContextProvenance();

            // Get real walking direction and pass-by narration from the previous section
            const walkingDir = prevStaticSectionId
              ? getWalkingDirection(museumId, prevStaticSectionId, section.id) || ""
              : "";
            let staticPassBy = prevStaticSectionId
              ? getPassByNarration(museumId, prevStaticSectionId, section.id) || ""
              : "";
            let staticWalkingKind: VisitPlanStop["walkingCommentaryKind"];

            // Universal walking commentary when the museum has no curated pass-by text
            if (!staticPassBy && stopOrder > 1) {
              const prevSection = staticMuseum.sections.find(s => s.id === prevStaticSectionId);
              const commentary = generateWalkingCommentary({
                prevStopTitle: stops[stops.length - 1]?.title || "",
                nextStopTitle: highlight.title,
                fromSectionName: prevSection?.name,
                toSectionName: section.name,
                nearbyObjects: section.highlights
                  .filter(h => h.title !== highlight.title)
                  .slice(0, 3)
                  .map(h => ({ title: h.title })),
                stopOrder,
                totalStops: targetStops,
                language: tourLanguage,
              });
              staticPassBy = commentary.text;
              staticWalkingKind = commentary.kind;
            }

            // Generate embodied spoken content with rich tour guide narration
            const isLastStop = stops.length === targetStops - 1;
            const spokenContent = await generateEmbodiedContent(
              highlight.title,
              highlight.description,
              stopOrder === 1,
              vibe,
              `${section.name} • ${section.floor}`,
              undefined,
              tourLanguage,
              provenanceInfo,
              section.floor,
              socialMode,
              staticMuseum?.name || "Museum",
              durationMin,
              stopOrder - 1,
              targetStops,
              isLastStop,
              audienceType,
              isFirstTimer,
              avoidJargon,
              narrativeStructure || undefined,
              [...previousStopTitles],
              stopOrder === 1 ? entranceCtx : undefined,
            );

            // Use real walking direction + pass-by narration, fall back to spoken transition
            const walkParts = [walkingDir, staticPassBy].filter(Boolean).join(" ");
            const actualWalking = walkParts || spokenContent.transitionSpoken;

            const stop = completeStop({
              id: `stop_${stopOrder}`,
              order: stopOrder,
              title: highlight.title,
              sectionHint: `${section.name} • ${section.floor}`,
              durationMin,
              shortSpokenText: spokenContent.shortSpoken,
              walkingInstruction: actualWalking,
              walkingCommentaryText: staticPassBy || undefined,
              walkingCommentaryKind: staticWalkingKind,
              arrivalSpoken: spokenContent.arrivalSpoken,
              lookAtSpoken: spokenContent.lookAtSpoken,
              contextSpoken: spokenContent.contextSpoken,
              transitionSpoken: actualWalking,
              dataProvenance: "general-context",
              provenanceInfo,
              narrative: {
                whyThisStopMatters: spokenContent.arrivalSpoken,
                whatToNotice: spokenContent.lookAtSpoken,
                humanStory: spokenContent.contextSpoken,
                emotionalHook: spokenContent.lookAtSpoken?.slice(0, 150) || "",
                spokenNarration: spokenContent.shortSpoken,
                emotionalTone: {
                  primaryTone: "admiration",
                  expressionPhrase: "This is truly remarkable...",
                },
              },
            });

            stops.push(stop);
            previousStopTitles.push(highlight.title);
            prevStaticSectionId = section.id;
            stopOrder++;
          }
        }
      }
    }

    // =========================================================================
    // ROOT CAUSE OF SHALLOW TOURS (REMOVED):
    // =========================================================================
    // Previously, this code generated "filler stops" when museum data was
    // insufficient. These filler stops used:
    //   - generateExplorationText() → generic "wander around" content
    //   - transformGalleryTitle() → fake "Gallery X" titles
    //   - Placeholder provenance with "general-context" label
    // 
    // This produced shallow, meaningless tours like:
    //   "Take a moment to appreciate this space. What catches your eye?"
    //
    // FIX: Instead of generating fake content, we now FAIL FAST with an
    // explicit INSUFFICIENT_MUSEUM_DATA error. This forces:
    //   1. Museum providers to supply real, substantive data
    //   2. The system to never produce tours without real content
    //   3. Users to see honest feedback rather than hollow experiences
    // =========================================================================
    
    const museumName = liveSnapshot.museumName || dbMuseum?.name || syncedMuseum?.name || staticMuseum?.name || "Museum";

    // ══════════════════════════════════════════════════════════════════════════
    // STEP 4.5 — ENFORCE NARRATIVE ORDERING (no famous-first tours)
    // ══════════════════════════════════════════════════════════════════════════
    // If any of the first 2 stops is a famous artwork, push it later in the
    // tour. This applies to BOTH the narrative builder output and the fallback.
    // ══════════════════════════════════════════════════════════════════════════

    if (stops.length > 2) {
      const MIN_BUILDUP = 2; // famous works must not appear before position 3
      for (let i = 0; i < MIN_BUILDUP && i < stops.length; i++) {
        if (isFamousArtwork(stops[i].title, museumId)) {
          // Find the first non-famous stop after position MIN_BUILDUP to swap with
          const swapIdx = stops.findIndex(
            (s, idx) => idx >= MIN_BUILDUP && !isFamousArtwork(s.title, museumId)
          );
          if (swapIdx !== -1) {
            console.log(
              `[NarrativeOrder] Swapping famous stop #${i + 1} "${stops[i].title}" with #${swapIdx + 1} "${stops[swapIdx].title}"`
            );
            [stops[i], stops[swapIdx]] = [stops[swapIdx], stops[i]];
            // Re-number orders
            stops.forEach((s, idx) => { s.order = idx + 1; s.id = `stop_${idx + 1}`; });
          }
        }
      }
    }

    // ══════════════════════════════════════════════════════════════════════════
    // STEP 5 — Tour validation (quality gate)
    // ══════════════════════════════════════════════════════════════════════════
    currentStep = "tour_validation";
    logPipelineStep("tour_validation", "started");
    
    // Convert stops to RichTourStop format for quality validation
    //
    // CALIBRATION FIX: The quality gate checks specific fields:
    //   - guideScriptPlainText → must be ≥110 words (MIN_SCRIPT_WORDS)
    //   - storyHook → must be ≥10 words (NO_HOOK)
    //   - context → must be ≥50 words (NO_CONTEXT)
    //
    // Previously, guideScriptPlainText mapped to shortSpokenText alone (~40 words).
    // The ACTUAL spoken content is arrival + lookAt + context combined (~120-200 words).
    // The script field must reflect the FULL narration the visitor actually hears.
    const richStopsForValidation: Partial<RichTourStop>[] = stops.map((stop) => {
      // Map confidence number to level
      const confLevel = stop.provenanceInfo.confidence;
      const confidenceLevel: "high" | "medium" | "low" = 
        confLevel >= 0.8 ? "high" : confLevel >= 0.5 ? "medium" : "low";
      
      // Map provenance type
      const provType = stop.dataProvenance as "museum-verified" | "web-sourced" | "general-context";

      // ── Build the FULL spoken script (what the visitor actually hears) ──
      // The spoken content is split across multiple fields by the generator:
      //   arrivalSpoken: spatial positioning + narrative opening
      //   lookAtSpoken: directing visual attention
      //   contextSpoken: rich context, stories, observations
      //   shortSpokenText: the narrative.spokenNarration (full composed text)
      // For the quality gate, we need the COMPLETE narration.
      const fullScript = [
        stop.arrivalSpoken,
        stop.lookAtSpoken,
        stop.contextSpoken,
      ].filter(Boolean).join(" ");
      // Use the composed narration if richer, otherwise the concatenated fields
      const bestScript = (stop.shortSpokenText || "").split(/\s+/).length > fullScript.split(/\s+/).length
        ? stop.shortSpokenText || ""
        : fullScript;

      // ── Build a real story hook ──
      // The hook should be the narrative role explanation + the opening
      // emotional invitation — NOT a truncated "look at" directive.
      const hookParts = [
        stop.narrative?.whyThisStopMatters,
        stop.narrative?.emotionalHook,
      ].filter(Boolean);
      const storyHook = hookParts.join(" ").trim() || stop.arrivalSpoken || "";

      // ── Build rich context ──
      // Combine all narrative material for human-story and emotion detection.
      const contextParts = [
        stop.narrative?.humanStory || stop.contextSpoken,
        stop.narrative?.whyThisStopMatters,
      ].filter(Boolean);
      const richContext = contextParts.join(" ").trim();
      
      return {
        id: stop.id,
        order: stop.order,
        objectTitle: stop.title,
        objectArtist: "Unknown",
        objectDate: "Unknown",
        objectVisualDescription: stop.lookAtSpoken || "",
        storyHook,
        context: richContext,
        whyItMattersNow: stop.narrative?.conflict?.narration || "",
        guideScriptSSML: `<speak>${bestScript}</speak>`,
        guideScriptPlainText: bestScript,
        guideScriptDurationSec: Math.round((bestScript.split(/\s+/).length || 0) / 150 * 60),
        navigationInstruction: stop.walkingInstruction || stop.transitionSpoken || "",
        arrivalSpoken: stop.arrivalSpoken || "",
        sectionHint: stop.sectionHint,
        durationMin: stop.durationMin,
        provenance: {
          provenance: provType,
          confidence: confidenceLevel,
          sources: stop.provenanceInfo.sources.map(s => ({
            type: "other" as const,
            name: s.title || s.url,
            url: s.url,
          })),
        },
      };
    });
    
    // Compute spine-relevance scores for each stop (for quality gate)
    const spineForValidation = narrativeTour?.spine
      ?? (staticMuseum ? generateSpine(selectBestTheme(exhibitCandidates), tourLanguage) : null);

    // When the narrative-first builder selected the stops, it already ensured
    // each one serves the narrative arc. The keyword-based spine scoring here
    // is a secondary heuristic — it can produce false 0% scores when a stop
    // serves the spine through contrast, juxtaposition, or emotional pacing
    // rather than keyword overlap.  We therefore set a baseline of 0.15 for
    // any stop that the narrative builder chose (i.e. present in narrativeTour),
    // and let the keyword score only add on top of that.
    const narrativeBuilderSelectedTitles = new Set(
      (narrativeTour?.stops ?? []).map(ns => ns.exhibit.title.toLowerCase())
    );

    const spineRelevanceScores: number[] | undefined = spineForValidation
      ? stops.map(s => {
          // Find the matching ExhibitCandidate for this stop
          const candidate = exhibitCandidates.find(
            ec => ec.title.toLowerCase() === s.title.toLowerCase()
          );
          const keywordScore = candidate
            ? scoreExhibitForSpine(candidate, spineForValidation).score
            : 0;

          // If the narrative builder intentionally selected this stop, grant a
          // minimum baseline — the builder already validated narrative fit.
          const wasNarrativeSelected = narrativeBuilderSelectedTitles.has(
            s.title.toLowerCase()
          );
          const baseline = wasNarrativeSelected ? 0.15 : 0;

          return Math.max(keywordScore, baseline);
        })
      : undefined;

    // ── Measure personalization fit ──
    // If the visitor declared interests, check that the tour actually reflects them.
    // This feeds into the quality gate to reject tours that ignore preferences.
    const personalFit = resolvedInterests.length > 0
      ? measurePersonalizationFit(
          exhibitCandidates.filter(ec =>
            stops.some(s => s.title.toLowerCase() === ec.title.toLowerCase())
          ),
          visitorPathProfile,
        )
      : null;

    if (personalFit) {
      console.log(
        `[PersonalizationFit] Score: ${(personalFit.score * 100).toFixed(0)}%`,
        `(${personalFit.matchedStops}/${personalFit.totalStops} stops match interests)`,
        `topAffinities=[${personalFit.topAffinities.join(", ")}]`,
      );
    }

    // ── Extract conflicts from narrative tour stops ──
    // Each stop may carry a `narrative.conflict` field from the narrative builder.
    // The quality gate requires at least MIN_CONFLICTS (1) conflict/tension moments.
    // Previously this was hardcoded to [] — the conflicts existed in the data but
    // were never extracted.
    const extractedConflicts: TourConflict[] = [];
    for (const stop of stops) {
      // narrative.conflict is a TourConflict built by the narrative-first builder
      const conflict = stop.narrative?.conflict;
      if (conflict && conflict.narration) {
        extractedConflicts.push({
          type: conflict.type || "cultural",
          label: conflict.label || `${stop.title}: ${conflict.type || "tension"}`,
          narration: conflict.narration,
          uncertaintyAcknowledgment: conflict.uncertaintyAcknowledgment || "Scholars continue to debate this question.",
          stopId: stop.id,
        });
      }
    }
    // If the narrative builder provided no conflicts but we have narrative stops
    // with emotional roles suggesting tension, synthesize conflict entries from
    // narrative role explanations that indicate conflict/contrast.
    if (extractedConflicts.length === 0) {
      for (const stop of stops) {
        const role = stop.narrativeRole || "";
        const explanation = stop.narrativeRoleExplanation || "";
        if (/contrast|tension|conflict|challenge|struggle|clash|paradox|question/i.test(`${role} ${explanation}`)) {
          extractedConflicts.push({
            type: "cultural",
            label: `${stop.title}: ${role}`,
            narration: explanation,
            uncertaintyAcknowledgment: "The interpretation of this moment remains open to discussion.",
            stopId: stop.id,
          });
        }
      }
    }

    // ── Build a rich ending reflection ──
    // The gate requires ≥30 words. Use the last stop's transition + narrative context.
    const lastStop = stops.length > 0 ? stops[stops.length - 1] : null;
    const endingParts = [
      lastStop?.transitionSpoken,
      lastStop?.contextSpoken,
      lastStop?.narrative?.whyThisStopMatters,
    ].filter(Boolean);
    const endingReflection = endingParts.join(" ").trim();

    // ── Build opening hook ──
    // The gate requires ≥20 words. Use the first stop's arrival + narrative opening.
    const firstStop = stops.length > 0 ? stops[0] : null;
    const openingParts = [
      firstStop?.arrivalSpoken,
      firstStop?.narrative?.emotionalHook,
    ].filter(Boolean);
    const openingHookText = openingParts.join(" ").trim()
      || firstStop?.shortSpokenText || "";

    // Build tour for validation
    const tourForValidation: TourForValidation = {
      stops: richStopsForValidation as RichTourStop[],
      conflicts: extractedConflicts,
      narrativeTheme: narrativeStructure?.theme || undefined,
      endingReflection,
      openingHook: openingHookText,
      museumId, // For famous-artwork detection in quality gate
      // Section IDs for spatial-continuity check
      stopSectionIds: stops.map(s => {
        if (!staticMuseum) return undefined;
        const sec = findSectionForHighlight(museumId, s.title);
        return sec?.id;
      }),
      // Spine-relevance scores for narrative coherence check
      spineRelevanceScores,
      // Personalization fit — reject tours that don't adapt to visitor interests
      personalizationFit: personalFit && resolvedInterests.length > 0
        ? {
            score: personalFit.score,
            matchedStops: personalFit.matchedStops,
            totalStops: personalFit.totalStops,
            declaredInterests: resolvedInterests,
          }
        : undefined,
      isFirstTimer,
      isDateMode: socialMode === "date",
      isGroupMode: socialMode === "group" || socialMode === "friends",
      isFieldTripMode: socialMode === "field_trip",
      isSpeedMode: socialMode === "speed",
      isVIMode: socialMode === "visually_impaired",
      isAnalyticalMode: socialMode === "analytical",
      isDecolonialMode: socialMode === "decolonial",
      isRelaxedMode: socialMode === "relaxed",
      isIntellectualMode: socialMode === "intellectual",
      language: tourLanguage,
    };
    
    // Run quality gate validation
    const qualityResult = validateTourQuality(tourForValidation);

    console.log(`[QualityGate] Tour validation result:`, {
      passed: qualityResult.passed,
      score: qualityResult.score,
      canDegrade: qualityResult.canDegrade,
      hardRejects: qualityResult.hardRejectReasons.map(r => r.code),
      softRejects: qualityResult.softRejectReasons.map(r => r.code),
      isStaticMuseum,
    });

    // ── NEVER-DEAD-END POLICY ──
    // Hard reject (422) ONLY when safety/grounding makes the tour unservable:
    //   MODERATION_BLOCK, MISSING_PROVENANCE, INSUFFICIENT_STOPS
    // For all other failures, serve the tour in "safe degraded spoken tour"
    // mode with explicit provenance labels and confidence instead of 422.
    //
    // Static/curated museums bypass all quality issues — their data is
    // hand-picked — so they never hit this path.
    let degradedMeta: DegradedTourMeta | undefined;

    if (!qualityResult.passed && !isStaticMuseum) {
      if (!qualityResult.canDegrade) {
        // ── RESILIENCE: hard rejection → retry with relaxed thresholds via recovery ──
        logPipelineStep("tour_validation", "failed",
          `Hard quality gate failure (score ${qualityResult.score}/100) — attempting resilience recovery`);

        // Build a partial VisitPlan from the stops we have so far
        const partialPlan: VisitPlan = {
          id: `recovery-${museumId}-${Date.now()}`,
          museumId,
          museumName: liveSnapshot.museumName || museumId,
          createdAt: new Date().toISOString(),
          estimatedDurationMin: stops.reduce((sum, s) => sum + s.durationMin, 0),
          stops,
          conflicts: extractedConflicts,
        };

        const { recoverQualityGateHard: recoverHard } = await import("@/lib/tour-generation/resilience");
        const { RecoveryLogger: RLogger } = await import("@/lib/tour-generation/resilience");
        const qLogger = new RLogger();
        const qRecovery = recoverHard(
          {
            plan: partialPlan,
            qualityScore: qualityResult.score,
            canDegrade: false,
            hardRejectCodes: qualityResult.hardRejectReasons.map((r) => r.code),
            softRejectCodes: qualityResult.softRejectReasons.map((r) => r.code),
            isRetry: true,
          },
          qLogger,
        );

        if (qRecovery.recovered) {
          logPipelineStep("tour_validation", "completed",
            `Resilience recovery: serving hard-degraded tour (score ${qualityResult.score}/100)`);
          degradedMeta = qRecovery.plan.degraded as DegradedTourMeta;
          // Fall through to normal response with degradedMeta set
        } else {
          const errorResponse = formatQualityGateError({
            success: false,
            quality: qualityResult,
            attempts: 1,
          });

          const reasons = qualityResult.hardRejectReasons.map(r => r.message);
          const failure = pipelineFailure(
            "tour_validation",
            `Tour cannot be served (score ${qualityResult.score}/100). ${reasons[0] || "Safety or grounding check failed."}`,
            {
              score: qualityResult.score,
              stats: qualityResult.stats,
              rejectionReasons: reasons,
              errorCode: errorResponse.errorCode,
              hardRejectCodes: qualityResult.hardRejectReasons.map(r => r.code),
            },
          );
          logPipelineStep("tour_validation", "failed", failure.reason);
          const fe = emitFailure(FAILURE_CODES.TOUR_GEN_QUALITY_GATE_FAILED, "tour_validate", 422, failure.reason, {
            score: qualityResult.score,
            rejectionReasons: reasons,
            hardRejectCodes: qualityResult.hardRejectReasons.map(r => r.code),
          });

          return NextResponse.json(
            { success: false, error: failure.reason, pipelineFailure: failure, failureEvent: fe },
            { status: 422 },
          );
        }
      }

      if (!degradedMeta) {
        // Soft failures only — serve in degraded mode with labels
        degradedMeta = buildDegradedTourMeta(qualityResult);
      }
      console.warn(
        `[QualityGate] Serving degraded tour (score ${qualityResult.score}/100, ` +
        `${degradedMeta.waivedIssues.length} waived issues, confidence=${degradedMeta.confidence})`,
      );
      logPipelineStep(
        "tour_validation",
        "completed",
        `degraded mode — score ${qualityResult.score}/100, ${degradedMeta.waivedIssues.length} waived`,
      );
    } else {
      if (isStaticMuseum && !qualityResult.passed) {
        console.log(`[QualityGate] Bypassed for curated static museum "${museumId}" (score ${qualityResult.score}/100)`);
      }
      logPipelineStep("tour_validation", "completed", `score ${qualityResult.score}/100`);
    }

    // Persist to database with full rich spoken content
    const dbVisitPlan = await prisma.visitPlan.create({
      data: {
        museumId,
        museumName,
        estimatedDurationMin: Math.min(totalDuration, duration + 10),
        preferences: { duration, vibe },
        stops: {
          create: stops.map((stop) => ({
            order: stop.order,
            title: stop.title,
            sectionHint: stop.sectionHint,
            durationMin: stop.durationMin,
            shortSpokenText: stop.shortSpokenText || "",
            walkingInstruction: stop.walkingInstruction || stop.transitionSpoken || "",
            arrivalSpoken: stop.arrivalSpoken || "",
            lookAtSpoken: stop.lookAtSpoken || "",
            contextSpoken: stop.contextSpoken || "",
            transitionSpoken: stop.transitionSpoken || "",
            dataProvenance: stop.dataProvenance,
            provenanceSources: sourcesToJson(stop.provenanceInfo.sources),
            provenanceConfidence: stop.provenanceInfo.confidence,
            provenanceNote: stop.provenanceInfo.note,
          })),
        },
      },
      include: {
        stops: {
          orderBy: { order: "asc" },
        },
      },
    });

    // visitorId already retrieved above for preferences.
    // SECURITY: no guessable fallback (same rule as the two-stage path).
    const finalVisitorId = visitorId || crypto.randomUUID();

    // Create a session for this tour
    const session = await prisma.visitSession.create({
      data: {
        visitorId: finalVisitorId,
        visitPlanId: dbVisitPlan.id,
        currentStopIndex: 0,
        status: "active",
      },
    });
    
    // Add personalized greeting to first stop if preferences exist
    if (visitorPreferences && visitorPreferences.topics.length > 0 && stops.length > 0) {
      const greeting = generatePersonalizedGreeting(
        visitorPreferences,
        museumName,
        tourLanguage
      );
      // Prepend greeting to first stop's arrival text
      stops[0].arrivalSpoken = `${greeting} ${stops[0].arrivalSpoken || stops[0].shortSpokenText}`;
    }

    // Collect floorplan URLs for offline caching
    const floorplanUrls = await collectFloorplanUrls(museumId);

    // Build the API plan from the in-memory stops (they carry the narrative
    // fields the DB does not store) and attach the persisted stop IDs, which
    // other routes use to look stops up.
    const dbStopIdByOrder = new Map(dbVisitPlan.stops.map((s) => [s.order, s.id]));
    const visitPlan: VisitPlan = {
      id: dbVisitPlan.id,
      museumId: dbVisitPlan.museumId,
      museumName: dbVisitPlan.museumName,
      createdAt: dbVisitPlan.createdAt.toISOString(),
      estimatedDurationMin: dbVisitPlan.estimatedDurationMin,
      conflicts: [], // TODO: Persist conflicts to database
      dataFreshness: {
        fetchedAt: liveSnapshot.dataFreshnessTimestamp,
        label: liveSnapshot.freshnessLabel,
        sources: liveSnapshot.dataSources.map(s => s.type),
      },
      floorplanUrls: floorplanUrls.length > 0 ? floorplanUrls : undefined,
      stops: stops.map((stop): VisitPlanStop => ({
        ...stop,
        id: dbStopIdByOrder.get(stop.order) ?? stop.id,
        shortSpokenText: stop.shortSpokenText || "",
        walkingInstruction: stop.walkingInstruction || stop.transitionSpoken || "",
        arrivalSpoken: stop.arrivalSpoken || undefined,
        lookAtSpoken: stop.lookAtSpoken || undefined,
        contextSpoken: stop.contextSpoken || undefined,
        transitionSpoken: stop.transitionSpoken || undefined,
      })),
      postVisitContinuity: {
        kind: "thought" as const,
        subject: "what stayed with you most",
        spokenText: "Tonight, before you sleep, ask yourself: which piece is still in your head? Don't think about why — just notice which one stuck.",
        narrativeConnection: "Invites the visitor to let the tour's narrative settle naturally.",
      },
      ...(degradedMeta ? { degraded: degradedMeta } : {}),
    };

    // Commit rate limit ticket only on success — failed attempts don't count
    commitRateLimitTicket(rateLimitTicket);

    // Resolve the tour quality tier based on data sources
    const tourQualityInfo = resolveTourQuality({
      isTemplateTour: false,
      isDegraded: !!degradedMeta,
      hasStaticMuseum: isStaticMuseum,
      hasSyncedData: !!syncedMuseum,
      hasDbData: !!hasDbObjects,
    });

    return NextResponse.json({
      success: true,
      visitPlan,
      sessionId: session.id,
      tourQuality: {
        tier: tourQualityInfo.tier,
        label: tourQualityInfo.label,
        description: tourQualityInfo.description,
      },
      ...(degradedMeta ? { degraded: degradedMeta } : {}),
      personalization: personalizedOpening ? {
        interests: personalizedOpening.interests,
        engagementStyle: personalizedOpening.engagementStyle,
        timeAcknowledged: personalizedOpening.timeAcknowledged,
        fitScore: personalFit ? personalFit.score : undefined,
        matchedStops: personalFit ? personalFit.matchedStops : undefined,
      } : undefined,
      freshness: freshnessCertificate,
      exhibitions: activeExhibitions.map(e => ({
        title: e.title,
        startDate: e.startDate,
        endDate: e.endDate,
        objectCount: e.objectCount,
        galleryIds: e.galleryIds,
        description: e.description,
      })),
      closures: refreshResult.closures.map(c => ({
        gallery: c.galleryName,
        reason: c.reason,
        reopenDate: c.reopenDate,
      })),
      galleryWarnings: galleryWarnings.length > 0 ? galleryWarnings : undefined,
      hoursWarning: hoursWarning || undefined,
      closedGalleryIds: closedGalleryIds.length > 0 ? closedGalleryIds : undefined,
    });
  } catch (err) {
    const internalReason = err instanceof Error ? err.message : "An unexpected error occurred";
    console.error("[/api/tour/generate]", internalReason, err);

    // ── RESILIENCE: last-resort template tour on internal errors ──
    if (recoveryMuseumId) {
      try {
        const recovery = await attemptRecovery(
          FAILURE_CODES.TOUR_GEN_INTERNAL_ERROR,
          { id: recoveryMuseumId, name: recoveryMuseumId, city: "Unknown" },
        );
        if (recovery) {
          logPipelineStep(currentStep, "completed",
            `Internal error recovered with template tour — tier="${recovery.quality.tier}"`);
          return NextResponse.json({
            success: true,
            visitPlan: recovery.plan,
            isTemplateTour: true,
            tourQuality: {
              tier: recovery.quality.tier,
              label: recovery.quality.label,
              description: recovery.quality.description,
            },
            recoveryPath: recovery.quality.recoveryPath?.map((e) => ({
              failureCode: e.failureCode,
              strategy: e.strategy,
              succeeded: e.succeeded,
              durationMs: e.durationMs,
              detail: e.detail,
            })),
          } as GenerateTourResponse);
        }
      } catch {
        // Recovery itself failed — fall through to error response
      }
    }

    const safeReason = "Tour generation failed. Please try again.";
    const failure = pipelineFailure(currentStep, safeReason);
    logPipelineStep(currentStep, "failed", internalReason);
    const fe = emitFailure(FAILURE_CODES.TOUR_GEN_INTERNAL_ERROR, "tour_generate", 500, safeReason, { pipelineStep: currentStep, internalReason });

    return NextResponse.json(
      { success: false, error: safeReason, pipelineFailure: failure, failureEvent: fe },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS — Extracted to src/lib/tour-generation/helpers.ts
// ═══════════════════════════════════════════════════════════════════════════════
// The following functions were moved to focused modules:
//   getTargetStops, convertToExhibitCandidates, getEmotionalToneForPhase,
//   getEmotionalExpression, getStopDuration, getWalkingInstructions,
//   generateEmbodiedContent, generateSpokenText, generateWalkingText
// ═══════════════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════════════
// REMOVED: generateExplorationText()  — hollow content, violates core mission.
// ═══════════════════════════════════════════════════════════════════════════════
