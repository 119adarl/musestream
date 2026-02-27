/**
 * =============================================================================
 * BUNDLE AUDIT — Static analysis of import graph for dead code detection
 * =============================================================================
 *
 * Tools for identifying:
 *   - Unreachable modules (imported by nothing)
 *   - Heavy imports that should be lazy-loaded
 *   - Duplicate imports across entry points
 *   - Bundle size budget enforcement
 */

// =============================================================================
// BUNDLE SIZE BUDGETS
// =============================================================================

export interface BundleBudget {
  /** Route or entry point name */
  route: string;
  /** Maximum gzipped JS in bytes */
  maxGzipBytes: number;
  /** Maximum uncompressed JS in bytes */
  maxRawBytes: number;
  /** Components that must be lazy-loaded for this route */
  requiredLazyImports: string[];
}

export const BUNDLE_BUDGETS: BundleBudget[] = [
  {
    route: "/visit",
    maxGzipBytes: 200 * 1024,
    maxRawBytes: 600 * 1024,
    requiredLazyImports: [
      "ScanSheet",
      "SerendipitySheet",
      "TourMapSheet",
      "PostTourSummaryOverlay",
      "OurEveningCard",
      "PostTourRecommendations",
    ],
  },
  {
    route: "/start",
    maxGzipBytes: 150 * 1024,
    maxRawBytes: 450 * 1024,
    requiredLazyImports: [],
  },
  {
    route: "/admin",
    maxGzipBytes: 250 * 1024,
    maxRawBytes: 750 * 1024,
    requiredLazyImports: [],
  },
];

// =============================================================================
// HEAVY IMPORTS — Libraries that must use selective imports
// =============================================================================

export interface HeavyImportRule {
  /** Package name */
  package: string;
  /** Allowed import patterns */
  allowedPatterns: RegExp[];
  /** Forbidden import patterns (e.g., barrel imports) */
  forbiddenPatterns: RegExp[];
  /** Estimated savings from selective imports (KB) */
  estimatedSavingsKB: number;
}

export const HEAVY_IMPORT_RULES: HeavyImportRule[] = [
  {
    package: "framer-motion",
    allowedPatterns: [
      /from ["']framer-motion["']/,
    ],
    forbiddenPatterns: [
      /import \* as .+ from ["']framer-motion["']/,
    ],
    estimatedSavingsKB: 40,
  },
  {
    package: "lucide-react",
    allowedPatterns: [
      /from ["']lucide-react["']/,
    ],
    forbiddenPatterns: [
      /import \* as .+ from ["']lucide-react["']/,
    ],
    estimatedSavingsKB: 60,
  },
];

// =============================================================================
// DEAD CODE DETECTION
// =============================================================================

export interface DeadModuleReport {
  /** Path relative to src/ */
  path: string;
  /** Whether any other file imports this module */
  isImported: boolean;
  /** Estimated size savings if removed (bytes) */
  estimatedSizeBytes: number;
  /** Recommendation */
  recommendation: "remove" | "lazy-load" | "keep";
}

/**
 * Directories known to contain future/experimental code that may not be imported.
 */
export const EXCLUDED_DIRECTORIES = [
  "src/lib/planner/future/",
  "src/lib/experimental/",
];

/**
 * Check if a module path belongs to a directory that should be excluded from builds.
 */
export function isExcludedPath(modulePath: string): boolean {
  return EXCLUDED_DIRECTORIES.some((dir) => modulePath.includes(dir));
}

// =============================================================================
// LAZY LOADING HELPER
// =============================================================================

/**
 * Components that should always be lazy-loaded on the visit page.
 * These are heavy modals/overlays that most users never open during a single tour.
 */
export const VISIT_PAGE_LAZY_COMPONENTS = [
  "ScanSheet",
  "SerendipitySheet",
  "TourMapSheet",
  "PostTourSummaryOverlay",
  "PostTourRecommendations",
  "OurEveningCard",
  "TourSuccessCelebration",
  "FirstTimerWelcome",
  "ThemedTourOverlay",
  "SocialPulsePanel",
  "MidTourSettingsPanel",
] as const;

/**
 * Core components that must NOT be lazy-loaded (critical path for tour experience).
 */
export const VISIT_PAGE_CRITICAL_COMPONENTS = [
  "AudioController",
  "StopNavigator",
  "SilenceMomentOverlay",
  "PocketModeOverlay",
  "LiveCaptions",
] as const;

/**
 * Validate that a set of lazy-loaded component names covers all required lazy imports.
 */
export function validateLazyImports(
  route: string,
  actualLazyImports: string[],
): { valid: boolean; missing: string[]; extra: string[] } {
  const budget = BUNDLE_BUDGETS.find((b) => b.route === route);
  if (!budget) return { valid: true, missing: [], extra: [] };

  const required = new Set(budget.requiredLazyImports);
  const actual = new Set(actualLazyImports);

  const missing = [...required].filter((r) => !actual.has(r));
  const extra = [...actual].filter((a) => !required.has(a));

  return { valid: missing.length === 0, missing, extra };
}

/**
 * Check if a bundle size is within budget.
 */
export function checkBundleBudget(
  route: string,
  gzipBytes: number,
): { withinBudget: boolean; budget: number; actual: number; overagePercent: number } {
  const budget = BUNDLE_BUDGETS.find((b) => b.route === route);
  if (!budget) return { withinBudget: true, budget: Infinity, actual: gzipBytes, overagePercent: 0 };

  const withinBudget = gzipBytes <= budget.maxGzipBytes;
  const overagePercent = withinBudget
    ? 0
    : Math.round(((gzipBytes - budget.maxGzipBytes) / budget.maxGzipBytes) * 100);

  return { withinBudget, budget: budget.maxGzipBytes, actual: gzipBytes, overagePercent };
}
