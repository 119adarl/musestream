/**
 * =============================================================================
 * REMEDIATION ENGINE — Auto-generate fix suggestions per violation
 * =============================================================================
 *
 * Every performance budget violation gets an actionable remediation
 * suggestion. Suggestions are specific to the violation type and include
 * concrete Next.js / React steps.
 *
 * =============================================================================
 */

import type { PerfViolation, WebVitalMetric, APICategory } from "./budget-types";

// =============================================================================
// REMEDIATION RULES
// =============================================================================

interface RemediationRule {
  /** Match condition */
  match: (v: PerfViolation) => boolean;
  /** Generate remediation text */
  suggest: (v: PerfViolation) => string;
}

const RULES: RemediationRule[] = [
  // ── BUNDLE SIZE: Total JS ─────────────────────────────────────────
  {
    match: (v) => v.id.startsWith("bundle-total-js"),
    suggest: () => [
      "1. Run `npx @next/bundle-analyzer` to identify the largest chunks",
      "2. Lazy-load heavy components with `next/dynamic` (e.g., tour player, map)",
      "3. Replace large libraries with lighter alternatives (e.g., date-fns → dayjs, lodash → native)",
      "4. Check for duplicate packages with `npx depcheck` and deduplicate",
      "5. Move server-only code out of client bundles using `'use server'` directive",
      "6. Enable Next.js `optimizePackageImports` in next.config for barrel exports",
    ].join("\n"),
  },

  // ── BUNDLE SIZE: Initial JS ────────────────────────────────────────
  {
    match: (v) => v.id.startsWith("bundle-initial-js"),
    suggest: () => [
      "1. Defer non-critical JS with `next/script strategy='lazyOnload'`",
      "2. Move analytics, chat widgets, and third-party scripts to `afterInteractive`",
      "3. Audit `_app.tsx` — providers and contexts loaded here block all routes",
      "4. Use React Server Components for data-fetching routes (no client JS shipped)",
      "5. Check if Tailwind is purging unused CSS properly in `tailwind.config.ts`",
    ].join("\n"),
  },

  // ── BUNDLE SIZE: Route-specific JS ─────────────────────────────────
  {
    match: (v) => v.id.startsWith("bundle-route-"),
    suggest: (v) => [
      `1. Profile ${v.affected} with \`next build --debug\` to see chunk composition`,
      "2. Split heavy components on this route with `dynamic(() => import(...))` ",
      "3. Check for unintentional imports pulling in large modules",
      "4. Move data processing to API routes / server actions (out of client bundle)",
      "5. Verify tree-shaking — named imports only, no `import * as`",
    ].join("\n"),
  },

  // ── BUNDLE SIZE: CSS ───────────────────────────────────────────────
  {
    match: (v) => v.id.includes("css"),
    suggest: () => [
      "1. Audit for unused CSS with `npx purgecss` or Tailwind's built-in purge",
      "2. Remove duplicate utility classes and consolidate component styles",
      "3. Consider CSS Modules or Tailwind (JIT) instead of global stylesheets",
      "4. Inline critical CSS and defer non-critical stylesheets",
    ].join("\n"),
  },

  // ── BUNDLE SIZE: Images ────────────────────────────────────────────
  {
    match: (v) => v.id.includes("image"),
    suggest: () => [
      "1. Use `next/image` with automatic WebP/AVIF optimization",
      "2. Set explicit `width` and `height` to prevent layout shift",
      "3. Use `priority` only for above-the-fold hero images",
      "4. Lazy-load below-the-fold images (default behavior in `next/image`)",
      "5. Compress images with `sharp` or use an image CDN (Cloudinary, imgix)",
    ].join("\n"),
  },

  // ── BUNDLE SIZE: Fonts ─────────────────────────────────────────────
  {
    match: (v) => v.id.includes("font"),
    suggest: () => [
      "1. Use `next/font` for automatic font optimization and self-hosting",
      "2. Subset fonts to only needed characters (Latin, extended Latin)",
      "3. Prefer `woff2` format (smallest file size)",
      "4. Use `font-display: swap` to prevent invisible text during load",
    ].join("\n"),
  },

  // ── WEB VITALS: LCP ───────────────────────────────────────────────
  {
    match: (v) => v.id.includes("LCP"),
    suggest: (v) => [
      `1. Identify the LCP element on ${v.affected} — usually hero image or heading`,
      "2. Preload the LCP image with `<link rel='preload'>` or `priority` prop",
      "3. Serve LCP images from CDN with appropriate Cache-Control headers",
      "4. Reduce server response time (TTFB) — check API routes and database queries",
      "5. Avoid render-blocking CSS and JS before the LCP element",
      "6. Use `fetchpriority='high'` on the LCP image element",
      "7. Consider SSG/ISR for static pages to eliminate server rendering time",
    ].join("\n"),
  },

  // ── WEB VITALS: INP ───────────────────────────────────────────────
  {
    match: (v) => v.id.includes("INP"),
    suggest: () => [
      "1. Profile with Chrome DevTools > Performance to find long tasks",
      "2. Break up long event handlers with `requestIdleCallback` or `scheduler.yield()`",
      "3. Debounce rapid interactions (scroll, input, resize handlers)",
      "4. Move heavy computation to Web Workers",
      "5. Reduce React re-renders with `React.memo`, `useMemo`, `useCallback`",
      "6. Virtualize long lists with `react-window` or `@tanstack/react-virtual`",
      "7. Avoid synchronous DOM reads immediately followed by writes (layout thrashing)",
    ].join("\n"),
  },

  // ── WEB VITALS: CLS ───────────────────────────────────────────────
  {
    match: (v) => v.id.includes("CLS"),
    suggest: () => [
      "1. Set explicit `width` and `height` on all images and videos",
      "2. Reserve space for dynamic content (ads, embeds) with `min-height`",
      "3. Use `font-display: optional` or preload fonts to prevent FOIT/FOUT shifts",
      "4. Avoid inserting content above existing content (e.g., banners, toasts)",
      "5. Use CSS `aspect-ratio` for responsive media containers",
      "6. Ensure skeleton loaders match the final rendered layout dimensions",
    ].join("\n"),
  },

  // ── WEB VITALS: FCP ───────────────────────────────────────────────
  {
    match: (v) => v.id.includes("FCP"),
    suggest: () => [
      "1. Reduce TTFB — optimize server response time and CDN config",
      "2. Inline critical CSS for above-the-fold content",
      "3. Remove render-blocking scripts from `<head>`",
      "4. Use `next/script` with `strategy='afterInteractive'` for non-critical JS",
    ].join("\n"),
  },

  // ── WEB VITALS: TTFB ──────────────────────────────────────────────
  {
    match: (v) => v.id.includes("TTFB"),
    suggest: () => [
      "1. Enable ISR (Incremental Static Regeneration) for pages that can be cached",
      "2. Use Edge Runtime for latency-sensitive API routes",
      "3. Check database query performance — add indexes, reduce N+1 queries",
      "4. Enable CDN caching with appropriate `Cache-Control` / `s-maxage` headers",
      "5. Use connection pooling for database connections (PgBouncer, Prisma Accelerate)",
    ].join("\n"),
  },

  // ── WEB VITALS: TBT ───────────────────────────────────────────────
  {
    match: (v) => v.id.includes("TBT"),
    suggest: () => [
      "1. Break up long JavaScript tasks (>50ms) into smaller chunks",
      "2. Defer non-essential initialization with `requestIdleCallback`",
      "3. Code-split large components with `next/dynamic`",
      "4. Reduce third-party script impact — defer analytics and tracking",
    ].join("\n"),
  },

  // ── API LATENCY: Tour Generation ───────────────────────────────────
  {
    match: (v) => v.id.includes("tour-generation"),
    suggest: () => [
      "1. Profile the LLM pipeline — identify slowest stages (prompt build, inference, post-process)",
      "2. Cache frequent prompt templates and museum context data",
      "3. Stream responses to reduce perceived latency (SSE/streaming)",
      "4. Use faster model variants for initial draft, upgrade for quality checks",
      "5. Pre-generate popular tours during off-peak hours (background jobs)",
      "6. Implement request coalescing for concurrent identical tour requests",
    ].join("\n"),
  },

  // ── API LATENCY: TTS ──────────────────────────────────────────────
  {
    match: (v) => v.id.includes("tts"),
    suggest: () => [
      "1. Check TTS provider cache hit rate — warm caches for popular stops",
      "2. Pre-synthesize audio for high-traffic museums during quiet hours",
      "3. Use Edge TTS as fast fallback when premium providers are slow",
      "4. Implement audio chunking — stream first segment while generating rest",
    ].join("\n"),
  },

  // ── API LATENCY: Error Rate ────────────────────────────────────────
  {
    match: (v) => v.id.includes("error-rate"),
    suggest: (v) => [
      `1. Check error logs for ${v.affected} — identify root cause patterns`,
      "2. Add retry logic with exponential backoff for transient failures",
      "3. Implement circuit breaker pattern for external dependencies",
      "4. Add input validation to reject malformed requests early",
      "5. Check for resource exhaustion (connection pool, memory, rate limits)",
    ].join("\n"),
  },

  // ── API LATENCY: Generic ───────────────────────────────────────────
  {
    match: (v) => v.category === "api_latency",
    suggest: (v) => [
      `1. Profile ${v.affected} endpoint with request timing breakdown`,
      "2. Add caching layer (Redis/in-memory) for frequently accessed data",
      "3. Optimize database queries — check for missing indexes, N+1 patterns",
      "4. Consider CDN/edge caching for read-heavy endpoints",
      "5. Implement response pagination to limit payload size",
    ].join("\n"),
  },
];

// =============================================================================
// APPLY REMEDIATION
// =============================================================================

/** Attach remediation suggestions to all violations */
export function applyRemediations(violations: PerfViolation[]): PerfViolation[] {
  return violations.map((v) => {
    if (v.remediation) return v; // Already has one
    const rule = RULES.find((r) => r.match(v));
    return {
      ...v,
      remediation: rule ? rule.suggest(v) : "Review the affected resource and optimize.",
    };
  });
}

/** Get remediation for a specific violation */
export function getRemediation(violation: PerfViolation): string {
  const rule = RULES.find((r) => r.match(violation));
  return rule ? rule.suggest(violation) : "Review the affected resource and optimize.";
}
