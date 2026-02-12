/**
 * =============================================================================
 * BUDGET DEFINITIONS — Concrete performance budgets for MuseStream
 * =============================================================================
 *
 * Mobile-first budgets targeting 3G / mid-tier Android devices:
 *
 *   BUNDLE SIZE     Based on HTTP Archive median + MuseStream requirements
 *   WEB VITALS      Google's "Good" thresholds with tighter mobile budgets
 *   API LATENCY     SLOs per endpoint category (tour gen, TTS, data, auth)
 *
 * =============================================================================
 */

import type {
  BundleBudget,
  WebVitalsBudget,
  APILatencySLO,
} from "./budget-types";

// =============================================================================
// BUNDLE SIZE BUDGETS
// =============================================================================

/** 1 KB constant for readability */
const KB = 1024;

export const BUNDLE_BUDGETS: BundleBudget[] = [
  // ── Total budgets ──────────────────────────────────────────────────
  {
    id: "total-js",
    label: "Total JavaScript (all routes)",
    scope: "total_js",
    maxBytes: 350 * KB,        // 350 KB parsed
    maxGzipBytes: 120 * KB,    // 120 KB gzipped
    enforcement: "block",
  },
  {
    id: "total-css",
    label: "Total CSS (all routes)",
    scope: "total_css",
    maxBytes: 80 * KB,         // 80 KB parsed
    maxGzipBytes: 25 * KB,     // 25 KB gzipped
    enforcement: "block",
  },

  // ── Initial load (first contentful paint critical path) ────────────
  {
    id: "initial-js",
    label: "Initial JavaScript (before interaction)",
    scope: "initial_js",
    maxBytes: 170 * KB,        // 170 KB parsed
    maxGzipBytes: 60 * KB,     // 60 KB gzipped
    enforcement: "block",
  },

  // ── Route-specific budgets ─────────────────────────────────────────
  {
    id: "route-home",
    label: "Home page JS",
    scope: "route_js",
    routePattern: "/",
    maxBytes: 100 * KB,
    maxGzipBytes: 35 * KB,
    enforcement: "block",
  },
  {
    id: "route-museum",
    label: "Museum page JS",
    scope: "route_js",
    routePattern: "/museum/[id]",
    maxBytes: 130 * KB,
    maxGzipBytes: 45 * KB,
    enforcement: "block",
  },
  {
    id: "route-tour",
    label: "Tour player JS",
    scope: "route_js",
    routePattern: "/tour/[id]",
    maxBytes: 180 * KB,
    maxGzipBytes: 65 * KB,
    enforcement: "warn",        // Tour player is feature-rich, warn don't block
  },
  {
    id: "route-pricing",
    label: "Pricing page JS",
    scope: "route_js",
    routePattern: "/pricing",
    maxBytes: 80 * KB,
    maxGzipBytes: 30 * KB,
    enforcement: "block",
  },

  // ── Asset budgets ──────────────────────────────────────────────────
  {
    id: "images-per-page",
    label: "Images per page (total)",
    scope: "image",
    maxBytes: 500 * KB,        // 500 KB total images per page
    maxGzipBytes: 500 * KB,    // Images don't compress much further
    enforcement: "warn",
  },
  {
    id: "fonts-total",
    label: "Custom fonts (total)",
    scope: "font",
    maxBytes: 100 * KB,
    maxGzipBytes: 80 * KB,
    enforcement: "warn",
  },
];

// =============================================================================
// CORE WEB VITALS BUDGETS
// =============================================================================

export const WEB_VITALS_BUDGETS: WebVitalsBudget[] = [
  // ── LCP (Largest Contentful Paint) ─────────────────────────────────
  // Google "Good": ≤ 2500ms, "Poor": > 4000ms
  // Our mobile budget: ≤ 2000ms (tighter for competitive advantage)
  {
    metric: "LCP",
    good: 2000,
    poor: 4000,
    budget: 2500,              // Must not exceed 2.5s
    unit: "ms",
    enforcement: "block",
    device: "mobile",
  },
  {
    metric: "LCP",
    good: 1500,
    poor: 3000,
    budget: 2000,              // Desktop has a tighter budget
    unit: "ms",
    enforcement: "warn",
    device: "desktop",
  },

  // ── INP (Interaction to Next Paint) ────────────────────────────────
  // Google "Good": ≤ 200ms, "Poor": > 500ms
  {
    metric: "INP",
    good: 150,
    poor: 500,
    budget: 200,               // Must not exceed 200ms
    unit: "ms",
    enforcement: "block",
    device: "mobile",
  },
  {
    metric: "INP",
    good: 100,
    poor: 400,
    budget: 150,
    unit: "ms",
    enforcement: "warn",
    device: "desktop",
  },

  // ── CLS (Cumulative Layout Shift) ──────────────────────────────────
  // Google "Good": ≤ 0.1, "Poor": > 0.25
  {
    metric: "CLS",
    good: 0.05,
    poor: 0.25,
    budget: 0.1,               // Must not exceed 0.1
    unit: "score",
    enforcement: "block",
    device: "both",
  },

  // ── FCP (First Contentful Paint) ───────────────────────────────────
  // Google "Good": ≤ 1800ms
  {
    metric: "FCP",
    good: 1500,
    poor: 3000,
    budget: 1800,
    unit: "ms",
    enforcement: "warn",
    device: "mobile",
  },

  // ── TTFB (Time to First Byte) ─────────────────────────────────────
  {
    metric: "TTFB",
    good: 500,
    poor: 1500,
    budget: 800,
    unit: "ms",
    enforcement: "warn",
    device: "mobile",
  },

  // ── TBT (Total Blocking Time — lab-only proxy for INP) ────────────
  {
    metric: "TBT",
    good: 200,
    poor: 600,
    budget: 300,               // 300ms max blocking time
    unit: "ms",
    enforcement: "warn",
    device: "mobile",
  },
];

// =============================================================================
// API LATENCY SLOs
// =============================================================================

export const API_LATENCY_SLOS: APILatencySLO[] = [
  {
    id: "slo-tour-generation",
    category: "tour_generation",
    label: "Tour generation (AI pipeline)",
    targets: {
      p50: 8000,              // 8s median (includes LLM call)
      p95: 15000,             // 15s at p95
      p99: 25000,             // 25s at p99
    },
    maxErrorRate: 0.02,       // 2% error budget
    enforcement: "block",
  },
  {
    id: "slo-tour-data",
    category: "tour_data",
    label: "Tour data fetch (cached)",
    targets: {
      p50: 200,
      p95: 500,
      p99: 1000,
    },
    maxErrorRate: 0.01,
    enforcement: "block",
  },
  {
    id: "slo-tts-synthesis",
    category: "tts_synthesis",
    label: "TTS audio synthesis",
    targets: {
      p50: 3000,              // 3s median for audio generation
      p95: 8000,
      p99: 15000,
    },
    maxErrorRate: 0.03,
    enforcement: "warn",
  },
  {
    id: "slo-museum-data",
    category: "museum_data",
    label: "Museum data API",
    targets: {
      p50: 150,
      p95: 400,
      p99: 800,
    },
    maxErrorRate: 0.01,
    enforcement: "block",
  },
  {
    id: "slo-auth",
    category: "auth",
    label: "Authentication endpoints",
    targets: {
      p50: 200,
      p95: 500,
      p99: 1000,
    },
    maxErrorRate: 0.005,       // 0.5% — auth must be reliable
    enforcement: "block",
  },
  {
    id: "slo-billing",
    category: "billing",
    label: "Billing / Stripe endpoints",
    targets: {
      p50: 500,
      p95: 1500,
      p99: 3000,
    },
    maxErrorRate: 0.01,
    enforcement: "warn",
  },
  {
    id: "slo-search",
    category: "search",
    label: "Museum search",
    targets: {
      p50: 100,
      p95: 300,
      p99: 600,
    },
    maxErrorRate: 0.01,
    enforcement: "warn",
  },
  {
    id: "slo-static",
    category: "static",
    label: "Static assets (CDN)",
    targets: {
      p50: 50,
      p95: 150,
      p99: 300,
    },
    maxErrorRate: 0.001,
    enforcement: "info",
  },
];

// =============================================================================
// HELPERS
// =============================================================================

export function getBundleBudget(id: string): BundleBudget | undefined {
  return BUNDLE_BUDGETS.find((b) => b.id === id);
}

export function getWebVitalsBudget(metric: string, device: string): WebVitalsBudget | undefined {
  return WEB_VITALS_BUDGETS.find(
    (b) => b.metric === metric && (b.device === device || b.device === "both"),
  );
}

export function getAPISLO(category: string): APILatencySLO | undefined {
  return API_LATENCY_SLOS.find((s) => s.category === category);
}
