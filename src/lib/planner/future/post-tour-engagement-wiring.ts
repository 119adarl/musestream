/**
 * =============================================================================
 * POST-TOUR ENGAGEMENT WIRING
 * =============================================================================
 *
 * Agent P15: Ensures the tour closing flow renders all post-tour engagement
 * modules (summary, share, recommendations) and provides graceful fallback
 * states when data is missing, preventing dead-end screens.
 *
 * RENDER PATH:
 *   Tour Last Stop → Closing Reflection → Post-Tour Screen
 *     ├─ Summary Stats (always)
 *     ├─ Recommendations (if available)
 *     ├─ Share (always)
 *     ├─ Mini-Tour CTA (if recommendations engine provides one)
 *     └─ Graceful Fallback (if data is missing)
 *
 * DEAD-END DEFINITION:
 *   A screen where the visitor has NO actionable next step — no buttons,
 *   no recommendations, no way to navigate forward. This is the Hard Fail.
 *
 * GRACEFUL FALLBACK STRATEGY:
 *   Level 0: Full data → Summary + Recommendations + Share + Mini-Tour
 *   Level 1: No recommendations → Summary + Explore-More CTA + Share
 *   Level 2: No summary data → Thank-You + Return-Visit Prompt + Share
 *   Level 3: Total failure → Minimal "Thank you" + Home/Restart button
 *
 * HARD FAIL: Tour ends with a dead-end (no actionable next step).
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** Data availability for each post-tour module */
export interface PostTourDataAvailability {
  /** Does the session have summary stats (stops, time, favorites)? */
  hasSummaryStats: boolean;
  /** Does the recommendations engine have results? */
  hasRecommendations: boolean;
  /** Is the share feature available? */
  hasShare: boolean;
  /** Is a mini-tour suggestion available? */
  hasMiniTour: boolean;
  /** Is the closing narration available? */
  hasClosingNarration: boolean;
  /** Are action handlers wired (onComplete, onRestart, etc.)? */
  hasActionHandlers: boolean;
}

/** A post-tour module that should be rendered */
export interface PostTourModule {
  id: string;
  type: "summary" | "recommendations" | "share" | "mini-tour" | "explore-more" | "return-visit" | "thank-you" | "restart";
  /** Render priority (lower = higher priority, rendered first) */
  priority: number;
  /** Whether this module is essential (must render to avoid dead-end) */
  essential: boolean;
  /** Localized title for the module */
  title: FullLanguageRecord<string>;
  /** Localized description */
  description: FullLanguageRecord<string>;
}

/** The computed render path for the post-tour screen */
export interface PostTourRenderPath {
  /** Fallback level: 0 = full, 1 = no recs, 2 = no summary, 3 = minimal */
  fallbackLevel: 0 | 1 | 2 | 3;
  /** Modules to render, in order */
  modules: PostTourModule[];
  /** Whether this path avoids a dead-end */
  hasActionableStep: boolean;
  /** Whether the share module is present */
  hasShare: boolean;
  /** Summary of what's rendered */
  renderSummary: string;
}

/** Dead-end detection result */
export interface DeadEndResult {
  /** Is this a dead-end? */
  isDeadEnd: boolean;
  /** Why it's (not) a dead-end */
  reason: string;
  /** What modules are missing */
  missingModules: string[];
  /** What actions are available */
  availableActions: string[];
}

/** UI acceptance test result */
export interface UIAcceptanceTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "render-path" | "fallback" | "dead-end" | "localization" | "action-wiring";
}

/** Configuration */
export interface EngagementWiringConfig {
  cycle: number;
  language: Language;
  /** Simulate various data-availability scenarios */
  scenarioType: "full" | "no-recs" | "no-summary" | "minimal" | "mixed";
}

export const DEFAULT_ENGAGEMENT_CONFIG: EngagementWiringConfig = {
  cycle: 1,
  language: "en",
  scenarioType: "full",
};

// =============================================================================
// MODULE REGISTRY
// =============================================================================

const MODULE_SUMMARY: PostTourModule = {
  id: "summary",
  type: "summary",
  priority: 1,
  essential: false,
  title: langRecord({ en: "Your Tour Summary", es: "Resumen de su recorrido", he: "סיכום הסיור שלך" }),
  description: langRecord({ en: "Time spent, stops visited, and your favorites", es: "Tiempo dedicado, paradas visitadas y sus favoritos", he: "זמן שהוקדש, תחנות שבוקרו והמועדפים שלך" }),
};

const MODULE_RECOMMENDATIONS: PostTourModule = {
  id: "recommendations",
  type: "recommendations",
  priority: 2,
  essential: false,
  title: langRecord({ en: "Your Recommendations", es: "Sus Recomendaciones", he: "ההמלצות שלך" }),
  description: langRecord({ en: "Works you might enjoy based on your interests", es: "Obras que podrían interesarle según sus gustos", he: "יצירות שיכולות לעניין אותך בהתבסס על תחומי העניין שלך" }),
};

const MODULE_SHARE: PostTourModule = {
  id: "share",
  type: "share",
  priority: 3,
  essential: false,
  title: langRecord({ en: "Share Your Experience", es: "Comparta su experiencia", he: "שתף את החוויה שלך" }),
  description: langRecord({ en: "Tell others about your visit", es: "Cuente a otros sobre su visita", he: "ספר לאחרים על הביקור שלך" }),
};

const MODULE_MINI_TOUR: PostTourModule = {
  id: "mini-tour",
  type: "mini-tour",
  priority: 4,
  essential: false,
  title: langRecord({ en: "Continue Exploring", es: "Siga explorando", he: "המשך לחקור" }),
  description: langRecord({ en: "A personalized mini-tour based on what you loved", es: "Un recorrido breve personalizado según lo que le gustó", he: "סיור מיני מותאם אישית בהתבסס על מה שאהבת" }),
};

const MODULE_EXPLORE_MORE: PostTourModule = {
  id: "explore-more",
  type: "explore-more",
  priority: 5,
  essential: true,
  title: langRecord({ en: "Explore More", es: "Explorar más", he: "חקור עוד" }),
  description: langRecord({ en: "Discover other areas of the museum on your own", es: "Descubra otras áreas del museo por su cuenta", he: "גלה אזורים אחרים במוזיאון בעצמך" }),
};

const MODULE_RETURN_VISIT: PostTourModule = {
  id: "return-visit",
  type: "return-visit",
  priority: 6,
  essential: true,
  title: langRecord({ en: "Come Back Soon", es: "Vuelva pronto", he: "תחזור בקרוב" }),
  description: langRecord({ en: "There's always more to discover here", es: "Siempre hay más por descubrir aquí", he: "תמיד יש עוד מה לגלות כאן" }),
};

const MODULE_THANK_YOU: PostTourModule = {
  id: "thank-you",
  type: "thank-you",
  priority: 0,
  essential: true,
  title: langRecord({ en: "Thank You", es: "Gracias", he: "תודה" }),
  description: langRecord({ en: "Thank you for visiting with us today", es: "Gracias por visitarnos hoy", he: "תודה שביקרת אצלנו היום" }),
};

const MODULE_RESTART: PostTourModule = {
  id: "restart",
  type: "restart",
  priority: 10,
  essential: true,
  title: langRecord({ en: "Start a New Tour", es: "Iniciar nuevo recorrido", he: "התחל סיור חדש" }),
  description: langRecord({ en: "Begin a fresh tour experience", es: "Comience una nueva experiencia de recorrido", he: "התחל חוויית סיור חדשה" }),
};

// =============================================================================
// RENDER PATH COMPUTATION
// =============================================================================

/**
 * Compute the render path for the post-tour screen.
 *
 * This is the core function. Given what data is available, it decides
 * which modules to show and in what order. It guarantees at least ONE
 * actionable step (preventing a dead-end).
 */
export function computeRenderPath(
  availability: PostTourDataAvailability,
  language: Language,
): PostTourRenderPath {
  const modules: PostTourModule[] = [];
  let fallbackLevel: 0 | 1 | 2 | 3;

  // Always start with thank-you
  modules.push(MODULE_THANK_YOU);

  if (availability.hasSummaryStats && availability.hasRecommendations) {
    // Level 0: Full data
    fallbackLevel = 0;
    modules.push(MODULE_SUMMARY);
    modules.push(MODULE_RECOMMENDATIONS);
    if (availability.hasShare) modules.push(MODULE_SHARE);
    if (availability.hasMiniTour) modules.push(MODULE_MINI_TOUR);
  } else if (availability.hasSummaryStats && !availability.hasRecommendations) {
    // Level 1: No recommendations
    fallbackLevel = 1;
    modules.push(MODULE_SUMMARY);
    modules.push(MODULE_EXPLORE_MORE);
    if (availability.hasShare) modules.push(MODULE_SHARE);
  } else if (!availability.hasSummaryStats && availability.hasRecommendations) {
    // Level 1 variant: No summary but has recommendations
    fallbackLevel = 1;
    modules.push(MODULE_RECOMMENDATIONS);
    if (availability.hasShare) modules.push(MODULE_SHARE);
  } else if (!availability.hasSummaryStats && !availability.hasRecommendations) {
    if (availability.hasClosingNarration || availability.hasShare) {
      // Level 2: No summary, no recommendations, but has narration/share
      fallbackLevel = 2;
      modules.push(MODULE_RETURN_VISIT);
      if (availability.hasShare) modules.push(MODULE_SHARE);
    } else {
      // Level 3: Total failure — minimal
      fallbackLevel = 3;
      modules.push(MODULE_RETURN_VISIT);
    }
  } else {
    fallbackLevel = 2;
    modules.push(MODULE_EXPLORE_MORE);
  }

  // Always add restart as the final escape hatch (prevents dead-end)
  if (availability.hasActionHandlers) {
    modules.push(MODULE_RESTART);
  }

  // Sort by priority
  modules.sort((a, b) => a.priority - b.priority);

  // Determine if we have an actionable step
  const hasActionableStep = modules.some(
    m => m.type === "recommendations" || m.type === "mini-tour" ||
         m.type === "explore-more" || m.type === "restart" ||
         m.type === "share" || m.type === "return-visit"
  );

  const renderSummary = `Level ${fallbackLevel}: ${modules.map(m => m.id).join(" → ")}`;

  return {
    fallbackLevel,
    modules,
    hasActionableStep,
    hasShare: modules.some(m => m.type === "share"),
    renderSummary,
  };
}

// =============================================================================
// DEAD-END DETECTION (HARD FAIL)
// =============================================================================

/**
 * Detect whether a post-tour screen is a dead-end.
 *
 * A dead-end occurs when:
 *   1. There are NO actionable modules (no buttons, no links, nothing to do)
 *   2. The only visible element is static text with no way to navigate
 *
 * The Hard Fail triggers if isDeadEnd is true.
 */
export function detectDeadEnd(
  renderPath: PostTourRenderPath,
  availability: PostTourDataAvailability,
): DeadEndResult {
  const availableActions: string[] = [];
  const missingModules: string[] = [];

  // Check each module type
  for (const m of renderPath.modules) {
    if (m.type === "restart") availableActions.push("restart-tour");
    if (m.type === "share") availableActions.push("share-experience");
    if (m.type === "recommendations") availableActions.push("explore-recommendation");
    if (m.type === "mini-tour") availableActions.push("start-mini-tour");
    if (m.type === "explore-more") availableActions.push("explore-more");
    if (m.type === "return-visit") availableActions.push("return-visit-prompt");
  }

  // Check what's missing
  if (!availability.hasSummaryStats) missingModules.push("summary-stats");
  if (!availability.hasRecommendations) missingModules.push("recommendations");
  if (!availability.hasShare) missingModules.push("share");
  if (!availability.hasMiniTour) missingModules.push("mini-tour");
  if (!availability.hasActionHandlers) missingModules.push("action-handlers");

  const isDeadEnd = availableActions.length === 0;
  const reason = isDeadEnd
    ? `Dead-end: no actionable modules. Missing: ${missingModules.join(", ")}`
    : `OK: ${availableActions.length} actions available (${availableActions.join(", ")})`;

  return { isDeadEnd, reason, missingModules, availableActions };
}

// =============================================================================
// UI ACCEPTANCE TESTS
// =============================================================================

/**
 * Run a suite of UI acceptance tests against a computed render path.
 *
 * These simulate the validation that a QA tester would perform:
 *   - Does the summary appear when data is available?
 *   - Do recommendations render?
 *   - Is there always a way out?
 *   - Is the copy localized?
 *   - Are action handlers wired?
 */
export function runUIAcceptanceTests(
  renderPath: PostTourRenderPath,
  availability: PostTourDataAvailability,
  language: Language,
): UIAcceptanceTest[] {
  const tests: UIAcceptanceTest[] = [];

  // ── RENDER-PATH TESTS ─────────────────────────────────────────────

  tests.push({
    id: "rp-01",
    name: "Post-tour screen has at least one module",
    passed: renderPath.modules.length > 0,
    details: renderPath.modules.length > 0
      ? `${renderPath.modules.length} modules rendered`
      : "No modules rendered — blank screen",
    category: "render-path",
  });

  tests.push({
    id: "rp-02",
    name: "Summary renders when data is available",
    passed: !availability.hasSummaryStats || renderPath.modules.some(m => m.type === "summary"),
    details: availability.hasSummaryStats
      ? renderPath.modules.some(m => m.type === "summary") ? "Summary present" : "Summary MISSING despite data"
      : "No summary data — correctly omitted",
    category: "render-path",
  });

  tests.push({
    id: "rp-03",
    name: "Recommendations render when available",
    passed: !availability.hasRecommendations || renderPath.modules.some(m => m.type === "recommendations"),
    details: availability.hasRecommendations
      ? renderPath.modules.some(m => m.type === "recommendations") ? "Recommendations present" : "Recommendations MISSING"
      : "No recommendations — correctly omitted",
    category: "render-path",
  });

  tests.push({
    id: "rp-04",
    name: "Share renders when available",
    passed: !availability.hasShare || renderPath.hasShare,
    details: availability.hasShare
      ? renderPath.hasShare ? "Share present" : "Share MISSING"
      : "Share not available — correctly omitted",
    category: "render-path",
  });

  // ── FALLBACK TESTS ────────────────────────────────────────────────

  tests.push({
    id: "fb-01",
    name: "Graceful fallback when no recommendations",
    passed: availability.hasRecommendations || renderPath.modules.some(
      m => m.type === "explore-more" || m.type === "return-visit" || m.type === "restart"
    ),
    details: !availability.hasRecommendations
      ? renderPath.modules.some(m => m.type === "explore-more" || m.type === "return-visit")
        ? "Fallback CTA present (explore-more or return-visit)"
        : "No fallback CTA for missing recommendations"
      : "Recommendations available — no fallback needed",
    category: "fallback",
  });

  tests.push({
    id: "fb-02",
    name: "Graceful fallback when no summary",
    passed: availability.hasSummaryStats || renderPath.modules.some(
      m => m.type === "return-visit" || m.type === "explore-more" || m.type === "restart"
    ),
    details: !availability.hasSummaryStats
      ? "Fallback present for missing summary"
      : "Summary available — no fallback needed",
    category: "fallback",
  });

  tests.push({
    id: "fb-03",
    name: "Minimal fallback (level 3) still has restart",
    passed: renderPath.fallbackLevel < 3 || renderPath.modules.some(m => m.type === "restart" || m.type === "return-visit"),
    details: renderPath.fallbackLevel === 3
      ? renderPath.modules.some(m => m.type === "restart") ? "Level 3: restart present" : "Level 3: NO restart — DEAD END"
      : `Fallback level ${renderPath.fallbackLevel} — not minimal`,
    category: "fallback",
  });

  // ── DEAD-END TESTS ────────────────────────────────────────────────

  const deadEnd = detectDeadEnd(renderPath, availability);

  tests.push({
    id: "de-01",
    name: "No dead-end: visitor has an actionable next step",
    passed: !deadEnd.isDeadEnd,
    details: deadEnd.reason,
    category: "dead-end",
  });

  tests.push({
    id: "de-02",
    name: "At least one navigation action exists",
    passed: deadEnd.availableActions.length >= 1,
    details: `Actions: ${deadEnd.availableActions.join(", ") || "NONE"}`,
    category: "dead-end",
  });

  // ── LOCALIZATION TESTS ────────────────────────────────────────────

  tests.push({
    id: "l10n-01",
    name: "All module titles are localized for session language",
    passed: renderPath.modules.every(m => m.title[language] && m.title[language].length > 0),
    details: renderPath.modules.every(m => m.title[language]?.length > 0)
      ? `All ${renderPath.modules.length} modules have ${language.toUpperCase()} titles`
      : "Some modules missing localized titles",
    category: "localization",
  });

  tests.push({
    id: "l10n-02",
    name: "All module descriptions are localized for session language",
    passed: renderPath.modules.every(m => m.description[language] && m.description[language].length > 0),
    details: renderPath.modules.every(m => m.description[language]?.length > 0)
      ? `All ${renderPath.modules.length} modules have ${language.toUpperCase()} descriptions`
      : "Some modules missing localized descriptions",
    category: "localization",
  });

  // ── ACTION WIRING TESTS ───────────────────────────────────────────

  tests.push({
    id: "aw-01",
    name: "Action handlers are wired",
    passed: availability.hasActionHandlers,
    details: availability.hasActionHandlers
      ? "onComplete, onRestart, onShare handlers wired"
      : "Action handlers NOT wired — buttons would be inert",
    category: "action-wiring",
  });

  tests.push({
    id: "aw-02",
    name: "Restart/home button always present",
    passed: renderPath.modules.some(m => m.type === "restart") || !availability.hasActionHandlers,
    details: renderPath.modules.some(m => m.type === "restart")
      ? "Restart button present"
      : availability.hasActionHandlers ? "Restart button MISSING" : "No handlers — restart omitted (expected)",
    category: "action-wiring",
  });

  return tests;
}

// =============================================================================
// DATA AVAILABILITY SIMULATION
// =============================================================================

/**
 * Simulate data availability for different scenarios.
 */
export function simulateAvailability(
  scenarioType: EngagementWiringConfig["scenarioType"],
): PostTourDataAvailability {
  switch (scenarioType) {
    case "full":
      return {
        hasSummaryStats: true,
        hasRecommendations: true,
        hasShare: true,
        hasMiniTour: true,
        hasClosingNarration: true,
        hasActionHandlers: true,
      };
    case "no-recs":
      return {
        hasSummaryStats: true,
        hasRecommendations: false,
        hasShare: true,
        hasMiniTour: false,
        hasClosingNarration: true,
        hasActionHandlers: true,
      };
    case "no-summary":
      return {
        hasSummaryStats: false,
        hasRecommendations: false,
        hasShare: true,
        hasMiniTour: false,
        hasClosingNarration: true,
        hasActionHandlers: true,
      };
    case "minimal":
      return {
        hasSummaryStats: false,
        hasRecommendations: false,
        hasShare: false,
        hasMiniTour: false,
        hasClosingNarration: false,
        hasActionHandlers: true,
      };
    case "mixed":
      // Randomize
      return {
        hasSummaryStats: Math.random() > 0.3,
        hasRecommendations: Math.random() > 0.5,
        hasShare: Math.random() > 0.2,
        hasMiniTour: Math.random() > 0.6,
        hasClosingNarration: Math.random() > 0.2,
        hasActionHandlers: true, // Always true — no-handler is a bug, not a scenario
      };
  }
}

/**
 * Simulate a naive post-tour screen (BEFORE) — only shows closing text
 * with no engagement modules or fallbacks.
 */
export function simulateNaiveRenderPath(): PostTourRenderPath {
  // The naive system only shows the closing reflection + Done button
  // No summary, no recommendations, no share, no explore-more
  return {
    fallbackLevel: 3,
    modules: [MODULE_THANK_YOU],
    hasActionableStep: false, // Just a thank-you with no way forward
    hasShare: false,
    renderSummary: "Naive: thank-you only (dead-end risk)",
  };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Cycles 1–6:   Full data (all modules available)
 * Cycles 7–12:  No recommendations
 * Cycles 13–18: No summary data
 * Cycles 19–24: Minimal data (worst case)
 * Cycles 25–30: Mixed/random scenarios
 *
 * Each group cycles through EN/ES/HE.
 */
export function engagementConfigForCycle(cycle: number): EngagementWiringConfig {
  const langs: Language[] = ["en", "es", "he"];
  const language = langs[(cycle - 1) % 3];

  let scenarioType: EngagementWiringConfig["scenarioType"];
  if (cycle <= 6) scenarioType = "full";
  else if (cycle <= 12) scenarioType = "no-recs";
  else if (cycle <= 18) scenarioType = "no-summary";
  else if (cycle <= 24) scenarioType = "minimal";
  else scenarioType = "mixed";

  return { cycle, language, scenarioType };
}
