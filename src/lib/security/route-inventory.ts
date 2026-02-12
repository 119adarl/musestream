/**
 * =============================================================================
 * ROUTE INVENTORY — Discover and classify all API routes
 * =============================================================================
 *
 * Scans the Next.js App Router file tree to build a complete inventory of
 * every API route, including:
 *
 *   - File path and URL pattern
 *   - Exported HTTP methods (GET, POST, PUT, DELETE, PATCH, HEAD)
 *   - Middleware protection level (from middleware-rules.ts)
 *   - Handler-level auth guard usage (defense-in-depth)
 *   - Rate limiting presence
 *   - Sensitive patterns (dev bypasses, NODE_ENV checks)
 *
 * This inventory is the input for all security audit checks.
 *
 * =============================================================================
 */

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";
import { classifyRoute } from "../middleware-rules";
import type { RouteProtection } from "../middleware-rules";

// =============================================================================
// TYPES
// =============================================================================

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD";

export interface RouteEntry {
  /** Relative file path from project root (e.g., src/app/api/admin/jobs/route.ts) */
  filePath: string;
  /** URL pattern (e.g., /api/admin/jobs) */
  urlPattern: string;
  /** HTTP methods exported by this route file */
  methods: HttpMethod[];
  /** Middleware protection level */
  middlewareProtection: RouteProtection;
  /** Raw source code (for analysis) */
  source: string;
}

export interface RouteAnalysis extends RouteEntry {
  /** Handler-level auth guards detected */
  guards: {
    hasRequireAdmin: boolean;
    hasRequireCurator: boolean;
    hasRequireCron: boolean;
    hasRequirePermission: boolean;
    hasAuthCall: boolean;       // Direct auth() call
    hasSessionCheck: boolean;   // session?.user or session.user
    hasAnyAuth: boolean;        // Any of the above
  };
  /** Rate limiting detected */
  rateLimit: {
    hasRateLimit: boolean;
    rateLimitName?: string;
  };
  /** Dangerous patterns */
  dangerousPatterns: {
    hasDevBypass: boolean;              // NODE_ENV === "development" bypass
    hasDevConsoleLog: boolean;          // console.log with secrets/tokens
    hasDangerouslySetInnerHTML: boolean;
    hasEvalOrFunction: boolean;
    hasHardcodedSecret: boolean;
  };
  /** HTTP semantics */
  httpSemantics: {
    returns401: boolean;  // 401 Unauthorized
    returns403: boolean;  // 403 Forbidden
    returns429: boolean;  // 429 Too Many Requests
  };
  /** Classification tags */
  tags: string[];
}

// =============================================================================
// ROUTE DISCOVERY
// =============================================================================

/**
 * Recursively discover all route.ts files under a directory.
 */
function findRouteFiles(dir: string, results: string[] = []): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return results;
  }

  for (const entry of entries) {
    const fullPath = join(dir, entry);
    try {
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        findRouteFiles(fullPath, results);
      } else if (entry === "route.ts" || entry === "route.js") {
        results.push(fullPath);
      }
    } catch {
      // Skip unreadable entries
    }
  }

  return results;
}

/**
 * Convert a file path to a URL pattern.
 *
 * src/app/api/admin/jobs/route.ts → /api/admin/jobs
 * src/app/api/group/[roomId]/ws/route.ts → /api/group/[roomId]/ws
 * src/app/api/auth/[...nextauth]/route.ts → /api/auth/[...nextauth]
 */
function filePathToUrlPattern(filePath: string, appDir: string): string {
  // Get path relative to app dir
  let rel = relative(appDir, filePath);

  // Remove route.ts suffix
  rel = rel.replace(/[/\\]route\.(ts|js)$/, "");

  // Normalize separators
  rel = rel.split(sep).join("/");

  // Ensure leading slash
  return "/" + rel;
}

/**
 * Extract exported HTTP methods from source code.
 */
function extractMethods(source: string): HttpMethod[] {
  const methods: HttpMethod[] = [];
  const methodNames: HttpMethod[] = ["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD"];

  for (const method of methodNames) {
    // Match patterns:
    //   export async function GET
    //   export function GET
    //   export const GET =
    //   export const { GET, POST } = handlers;   (NextAuth destructured)
    const pattern = new RegExp(
      `export\\s+(async\\s+)?function\\s+${method}\\b` +
        `|export\\s+(const|let)\\s+${method}\\s*=` +
        `|export\\s+(const|let)\\s+\\{[^}]*\\b${method}\\b[^}]*\\}`,
    );
    if (pattern.test(source)) {
      methods.push(method);
    }
  }

  return methods;
}

// =============================================================================
// ROUTE ANALYSIS
// =============================================================================

/**
 * Analyze a single route file for security properties.
 */
function analyzeRoute(entry: RouteEntry): RouteAnalysis {
  const { source } = entry;

  // --- Auth guards ---
  const hasRequireAdmin = /requireAdmin\s*\(/.test(source);
  const hasRequireCurator = /requireCurator\s*\(/.test(source);
  const hasRequireCron = /requireCron\s*\(/.test(source);
  const hasRequirePermission = /requirePermission\s*\(/.test(source);
  const hasAuthCall = /\bauth\s*\(\s*\)/.test(source) && !source.includes("nextauth");
  const hasSessionCheck = /session\??\.(user|auth)/.test(source);

  const hasAnyAuth =
    hasRequireAdmin ||
    hasRequireCurator ||
    hasRequireCron ||
    hasRequirePermission ||
    hasAuthCall ||
    hasSessionCheck;

  // --- Rate limiting ---
  const hasRateLimit =
    /checkRateLimit|isRateLimited|RATE_LIMIT_/.test(source) ||
    /rateLimit|rateLimiter|rate.limit/i.test(source);
  const rateLimitMatch = source.match(/RATE_LIMIT_(\w+)/);

  // --- Dangerous patterns ---
  const hasDevBypass =
    /process\.env\.NODE_ENV\s*===?\s*["']development["']/.test(source) &&
    (/return\s|NextResponse|Response\(/.test(source.split("development")[1]?.slice(0, 200) || ""));
  const hasDevConsoleLog =
    /console\.log\(.*(?:token|secret|password|key)/i.test(source);
  const hasDangerouslySetInnerHTML = /dangerouslySetInnerHTML/.test(source);
  const hasEvalOrFunction =
    /\beval\s*\(/.test(source) || /new\s+Function\s*\(/.test(source);
  const hasHardcodedSecret =
    /["'](sk_|pk_|whsec_|re_|ghp_|ghs_)[a-zA-Z0-9]{10,}["']/.test(source);

  // --- HTTP semantics ---
  const returns401 = /status:\s*401/.test(source) || /\b401\b/.test(source);
  const returns403 = /status:\s*403/.test(source) || /\b403\b/.test(source);
  const returns429 = /status:\s*429/.test(source) || /\b429\b/.test(source);

  // --- Tags ---
  const tags: string[] = [];

  if (entry.urlPattern.startsWith("/api/admin")) tags.push("admin");
  if (entry.urlPattern.startsWith("/api/cron")) tags.push("cron");
  if (entry.urlPattern.startsWith("/api/auth")) tags.push("auth");
  if (entry.urlPattern.startsWith("/api/webhooks")) tags.push("webhook");
  if (entry.urlPattern.startsWith("/api/moderation")) tags.push("moderation");
  if (entry.urlPattern.startsWith("/api/billing")) tags.push("billing");
  if (entry.urlPattern.startsWith("/api/group")) tags.push("group");

  if (entry.middlewareProtection === "public") tags.push("public");
  if (entry.middlewareProtection === "admin") tags.push("requires-admin");
  if (entry.middlewareProtection === "curator") tags.push("requires-curator");
  if (entry.middlewareProtection === "super_admin") tags.push("requires-super-admin");

  if (hasRateLimit) tags.push("rate-limited");
  if (!hasAnyAuth && entry.middlewareProtection === "public") tags.push("unguarded");

  return {
    ...entry,
    guards: {
      hasRequireAdmin,
      hasRequireCurator,
      hasRequireCron,
      hasRequirePermission,
      hasAuthCall,
      hasSessionCheck,
      hasAnyAuth,
    },
    rateLimit: {
      hasRateLimit,
      rateLimitName: rateLimitMatch?.[1],
    },
    dangerousPatterns: {
      hasDevBypass,
      hasDevConsoleLog,
      hasDangerouslySetInnerHTML,
      hasEvalOrFunction,
      hasHardcodedSecret,
    },
    httpSemantics: {
      returns401,
      returns403,
      returns429,
    },
    tags,
  };
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Build a complete inventory of all API routes with security analysis.
 *
 * @param projectRoot — Absolute path to the project root
 */
export function buildRouteInventory(projectRoot: string): RouteAnalysis[] {
  const appDir = join(projectRoot, "src", "app");
  const apiDir = join(appDir, "api");

  const routeFiles = findRouteFiles(apiDir);

  const entries: RouteEntry[] = routeFiles.map((filePath) => {
    const source = readFileSync(filePath, "utf-8");
    const relPath = relative(projectRoot, filePath);
    const urlPattern = filePathToUrlPattern(filePath, appDir);

    return {
      filePath: relPath,
      urlPattern,
      methods: extractMethods(source),
      middlewareProtection: classifyRoute(urlPattern),
      source,
    };
  });

  return entries.map(analyzeRoute);
}

/**
 * Get a summary of the route inventory (without source code).
 */
export function summarizeInventory(
  inventory: RouteAnalysis[],
): Array<Omit<RouteAnalysis, "source">> {
  return inventory.map(({ source: _source, ...rest }) => rest);
}
