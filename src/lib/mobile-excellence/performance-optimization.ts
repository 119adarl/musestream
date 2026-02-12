/**
 * =============================================================================
 * PERFORMANCE OPTIMIZATION — Museum-floor mobile performance
 * =============================================================================
 *
 * Real-world museum conditions:
 *   - WiFi: 5-15 Mbps shared across 200+ visitors, high latency (80-300ms)
 *   - Cellular: 2-8 Mbps (concrete walls, RF interference), variable
 *   - Devices: 40% low-end Android (2-3GB RAM, Snapdragon 400-series)
 *   - Context: One-handed, walking, glancing at phone briefly
 *
 * Performance targets (museum-floor baseline):
 *   - TTI < 3.5s on 3G / low-end Android
 *   - LCP < 2.0s on museum WiFi
 *   - INP < 150ms on any device
 *   - Total JS < 120KB gzipped (initial load)
 *   - Audio playback start < 1.5s (cached) / 3s (network)
 *
 * =============================================================================
 */

// =============================================================================
// TYPES — NETWORK PROFILES
// =============================================================================

export interface NetworkProfile {
  id: string;
  name: string;
  description: string;
  /** Download speed in kbps */
  downloadKbps: number;
  /** Upload speed in kbps */
  uploadKbps: number;
  /** Round-trip time in ms */
  rttMs: number;
  /** Packet loss percentage */
  packetLossPct: number;
  /** Connection type */
  connectionType: "wifi" | "4g" | "3g" | "2g" | "offline";
  /** Whether connection is intermittent */
  intermittent: boolean;
}

export const MUSEUM_NETWORK_PROFILES: NetworkProfile[] = [
  {
    id: "museum_wifi_good",
    name: "Museum WiFi (Good)",
    description: "Modern museum with dedicated visitor WiFi, moderate crowd",
    downloadKbps: 12000,
    uploadKbps: 4000,
    rttMs: 80,
    packetLossPct: 0.5,
    connectionType: "wifi",
    intermittent: false,
  },
  {
    id: "museum_wifi_congested",
    name: "Museum WiFi (Congested)",
    description: "Peak hours, 200+ concurrent visitors on shared WiFi",
    downloadKbps: 3000,
    uploadKbps: 1000,
    rttMs: 200,
    packetLossPct: 2,
    connectionType: "wifi",
    intermittent: true,
  },
  {
    id: "museum_wifi_poor",
    name: "Museum WiFi (Poor / Dead Zones)",
    description: "Large museum, underground galleries, WiFi dead zones",
    downloadKbps: 800,
    uploadKbps: 200,
    rttMs: 400,
    packetLossPct: 5,
    connectionType: "wifi",
    intermittent: true,
  },
  {
    id: "museum_cellular_4g",
    name: "4G Inside Museum",
    description: "Cellular signal through concrete/marble walls",
    downloadKbps: 5000,
    uploadKbps: 2000,
    rttMs: 120,
    packetLossPct: 1,
    connectionType: "4g",
    intermittent: false,
  },
  {
    id: "museum_cellular_3g",
    name: "3G Inside Museum",
    description: "Weak cellular in basement/underground galleries",
    downloadKbps: 1500,
    uploadKbps: 500,
    rttMs: 300,
    packetLossPct: 3,
    connectionType: "3g",
    intermittent: true,
  },
  {
    id: "museum_offline",
    name: "Offline / No Signal",
    description: "Deep underground, Faraday-cage-like rooms, or airplane mode",
    downloadKbps: 0,
    uploadKbps: 0,
    rttMs: 0,
    packetLossPct: 100,
    connectionType: "offline",
    intermittent: false,
  },
];

// =============================================================================
// TYPES — PERFORMANCE BUDGETS (MOBILE-SPECIFIC)
// =============================================================================

export interface MobilePerfBudget {
  id: string;
  name: string;
  category: "js_payload" | "hydration" | "interaction" | "render" | "network" | "audio";
  /** Budget value */
  budget: number;
  /** Unit of measurement */
  unit: "ms" | "KB" | "count" | "score";
  /** Device tier this applies to */
  deviceTier: "low_end" | "mid_range" | "high_end" | "all";
  /** Network condition this targets */
  networkProfile: string;
  /** Enforcement level */
  enforcement: "block" | "warn";
  /** Fix suggestion if violated */
  remediation: string;
}

export const MOBILE_PERF_BUDGETS: MobilePerfBudget[] = [
  // ── JS Payload ──────────────────────────────────────────────────

  {
    id: "initial-js-gzip",
    name: "Initial JS (gzipped)",
    category: "js_payload",
    budget: 60,
    unit: "KB",
    deviceTier: "all",
    networkProfile: "museum_wifi_congested",
    enforcement: "block",
    remediation: "Code-split route components. Move non-critical JS to dynamic imports. Check for accidental barrel imports.",
  },
  {
    id: "tour-player-js",
    name: "Tour Player JS (gzipped)",
    category: "js_payload",
    budget: 35,
    unit: "KB",
    deviceTier: "all",
    networkProfile: "museum_wifi_congested",
    enforcement: "block",
    remediation: "Lazy-load map, Q&A, and sharing components. Inline critical audio player JS.",
  },
  {
    id: "third-party-js",
    name: "Third-party JS (gzipped)",
    category: "js_payload",
    budget: 25,
    unit: "KB",
    deviceTier: "all",
    networkProfile: "museum_wifi_congested",
    enforcement: "warn",
    remediation: "Defer analytics. Use lightweight alternatives (e.g., plausible over GA4). Tree-shake unused SDK methods.",
  },

  // ── Hydration ───────────────────────────────────────────────────

  {
    id: "hydration-time-low-end",
    name: "Hydration Time (Low-End Android)",
    category: "hydration",
    budget: 800,
    unit: "ms",
    deviceTier: "low_end",
    networkProfile: "museum_wifi_congested",
    enforcement: "block",
    remediation: "Use React Server Components for static content. Implement progressive hydration — only hydrate above-the-fold interactive elements first.",
  },
  {
    id: "hydration-time-mid",
    name: "Hydration Time (Mid-Range)",
    category: "hydration",
    budget: 400,
    unit: "ms",
    deviceTier: "mid_range",
    networkProfile: "museum_wifi_good",
    enforcement: "warn",
    remediation: "Reduce component tree depth. Memoize expensive computations. Use Suspense boundaries.",
  },

  // ── Interaction ─────────────────────────────────────────────────

  {
    id: "inp-low-end",
    name: "INP (Low-End Android)",
    category: "interaction",
    budget: 200,
    unit: "ms",
    deviceTier: "low_end",
    networkProfile: "museum_wifi_congested",
    enforcement: "block",
    remediation: "Debounce scroll handlers. Use CSS transitions over JS animations. Move computation to Web Workers.",
  },
  {
    id: "tap-response",
    name: "Tap-to-Response (Audio Play Button)",
    category: "interaction",
    budget: 100,
    unit: "ms",
    deviceTier: "all",
    networkProfile: "museum_wifi_congested",
    enforcement: "block",
    remediation: "Pre-buffer next audio segment. Use immediate visual feedback (animation starts on tap, audio streams in). Avoid layout shifts on tap.",
  },
  {
    id: "navigation-transition",
    name: "Stop-to-Stop Navigation",
    category: "interaction",
    budget: 300,
    unit: "ms",
    deviceTier: "all",
    networkProfile: "museum_wifi_congested",
    enforcement: "warn",
    remediation: "Prefetch next stop data. Use optimistic UI transitions. Cache stop content in memory.",
  },

  // ── Render ──────────────────────────────────────────────────────

  {
    id: "lcp-museum-wifi",
    name: "LCP (Museum WiFi)",
    category: "render",
    budget: 2000,
    unit: "ms",
    deviceTier: "mid_range",
    networkProfile: "museum_wifi_congested",
    enforcement: "block",
    remediation: "Inline critical CSS. Preload hero image. Use <link rel=preload> for primary font. Server-render above-the-fold content.",
  },
  {
    id: "cls-tour-player",
    name: "CLS (Tour Player)",
    category: "render",
    budget: 0.05,
    unit: "score",
    deviceTier: "all",
    networkProfile: "museum_wifi_good",
    enforcement: "block",
    remediation: "Reserve space for audio player, map, and images with aspect-ratio CSS. Avoid dynamic content injection above the fold.",
  },
  {
    id: "fcp-3g",
    name: "FCP on 3G",
    category: "render",
    budget: 2500,
    unit: "ms",
    deviceTier: "low_end",
    networkProfile: "museum_cellular_3g",
    enforcement: "warn",
    remediation: "Enable streaming SSR. Minimize critical request chain. Use font-display: swap. Inline critical CSS.",
  },

  // ── Network ─────────────────────────────────────────────────────

  {
    id: "critical-requests",
    name: "Critical Request Chain Length",
    category: "network",
    budget: 3,
    unit: "count",
    deviceTier: "all",
    networkProfile: "museum_cellular_3g",
    enforcement: "warn",
    remediation: "Inline critical CSS and fonts. Preconnect to CDN. Use HTTP/2 push for key resources.",
  },
  {
    id: "total-requests-initial",
    name: "Total Requests (Initial Load)",
    category: "network",
    budget: 15,
    unit: "count",
    deviceTier: "all",
    networkProfile: "museum_wifi_congested",
    enforcement: "warn",
    remediation: "Bundle small assets. Use CSS sprites or SVG symbols. Defer non-critical requests.",
  },

  // ── Audio ───────────────────────────────────────────────────────

  {
    id: "audio-start-cached",
    name: "Audio Playback Start (Cached)",
    category: "audio",
    budget: 500,
    unit: "ms",
    deviceTier: "all",
    networkProfile: "museum_wifi_congested",
    enforcement: "block",
    remediation: "Pre-decode cached audio. Keep AudioContext alive. Use instant-play buffer strategy.",
  },
  {
    id: "audio-start-network",
    name: "Audio Playback Start (Network)",
    category: "audio",
    budget: 2500,
    unit: "ms",
    deviceTier: "all",
    networkProfile: "museum_wifi_congested",
    enforcement: "warn",
    remediation: "Stream audio with range requests. Start playback before full download. Show loading state immediately.",
  },
];

// =============================================================================
// TYPES — JS OPTIMIZATION STRATEGIES
// =============================================================================

export interface OptimizationStrategy {
  id: string;
  name: string;
  category: "code_splitting" | "tree_shaking" | "lazy_loading" | "preloading" | "caching" | "compression" | "hydration";
  description: string;
  impact: "high" | "medium" | "low";
  effort: "low" | "medium" | "high";
  /** Expected improvement */
  expectedGain: string;
  /** Implementation steps */
  steps: string[];
  /** Which routes benefit most */
  affectedRoutes: string[];
}

export const OPTIMIZATION_STRATEGIES: OptimizationStrategy[] = [
  {
    id: "rsc-static-content",
    name: "React Server Components for Static Content",
    category: "hydration",
    description: "Move museum info, artwork descriptions, and tour metadata to RSC. Zero client JS for read-only content.",
    impact: "high",
    effort: "medium",
    expectedGain: "-40KB initial JS, -300ms hydration on low-end",
    steps: [
      "Identify components with no interactivity (ArtworkCard, MuseumHeader, TourDescription)",
      "Convert to async server components with 'use server' annotation",
      "Move data fetching into server component bodies",
      "Use 'use client' only for interactive islands (AudioPlayer, MapView, QAPanel)",
    ],
    affectedRoutes: ["/tour/[id]", "/museum/[id]", "/"],
  },
  {
    id: "route-code-splitting",
    name: "Aggressive Route-Based Code Splitting",
    category: "code_splitting",
    description: "Split tour player, map, Q&A, and sharing into separate chunks loaded on demand",
    impact: "high",
    effort: "low",
    expectedGain: "-25KB initial JS per route",
    steps: [
      "Use next/dynamic for MapView, QAPanel, ShareSheet, OfflineManager",
      "Add loading skeletons for each dynamically imported component",
      "Verify chunks are named and cache-friendly (webpack magic comments)",
      "Set up prefetch hints for likely-next routes",
    ],
    affectedRoutes: ["/tour/[id]"],
  },
  {
    id: "audio-player-inline",
    name: "Inline Critical Audio Player JS",
    category: "lazy_loading",
    description: "The audio player must respond instantly to taps. Inline its minimal JS in the page shell.",
    impact: "high",
    effort: "medium",
    expectedGain: "-100ms tap-to-play latency",
    steps: [
      "Extract minimal AudioPlayer core (~3KB) that handles play/pause/seek",
      "Inline it in the tour page shell (not a separate chunk)",
      "Lazy-load advanced features (speed control, sleep timer, visualizer)",
      "Keep AudioContext alive across stop transitions",
    ],
    affectedRoutes: ["/tour/[id]"],
  },
  {
    id: "prefetch-next-stop",
    name: "Predictive Next-Stop Prefetch",
    category: "preloading",
    description: "Prefetch next stop's content and audio while user is at current stop",
    impact: "high",
    effort: "medium",
    expectedGain: "Instant stop transitions, -2s audio start for next stop",
    steps: [
      "Detect current stop from URL/state",
      "Prefetch next stop data via <link rel=prefetch>",
      "Pre-buffer next stop's first 10 seconds of audio",
      "Use Intersection Observer to trigger prefetch when user scrolls to 'Next Stop' CTA",
      "Respect data-saver mode (skip prefetch on metered connections)",
    ],
    affectedRoutes: ["/tour/[id]"],
  },
  {
    id: "image-optimization",
    name: "Artwork Image Optimization Pipeline",
    category: "compression",
    description: "Serve artwork images at exactly the right size and format for the device",
    impact: "medium",
    effort: "low",
    expectedGain: "-60% image transfer size",
    steps: [
      "Use next/image with sizes prop tuned to actual container widths",
      "Serve AVIF with WebP fallback (next/image handles this)",
      "Set priority on LCP image (first artwork in tour)",
      "Use blur placeholder from LQIP (low-quality image placeholder)",
      "Lazy-load below-the-fold artwork images",
    ],
    affectedRoutes: ["/tour/[id]", "/museum/[id]"],
  },
  {
    id: "font-optimization",
    name: "Font Loading Strategy",
    category: "preloading",
    description: "Eliminate font-related layout shifts and reduce blocking time",
    impact: "medium",
    effort: "low",
    expectedGain: "-200ms FCP, zero font CLS",
    steps: [
      "Use next/font/google with subset and display: swap",
      "Preload primary font weight (400) only, lazy-load bold (700)",
      "Use system font stack as fallback with size-adjust metric overrides",
      "Limit to 2 font families maximum",
    ],
    affectedRoutes: ["*"],
  },
  {
    id: "sw-cache-strategy",
    name: "Service Worker Cache Strategy",
    category: "caching",
    description: "Cache app shell and critical assets for instant repeat loads and offline support",
    impact: "high",
    effort: "high",
    expectedGain: "Instant repeat loads, offline-capable tour playback",
    steps: [
      "Precache app shell (HTML, critical JS/CSS) on install",
      "Stale-while-revalidate for API responses (tour data, museum info)",
      "Cache-first for audio files (immutable content-addressed)",
      "Network-first for user-specific data (auth, subscription status)",
      "Implement offline queue for analytics events",
    ],
    affectedRoutes: ["*"],
  },
  {
    id: "tree-shake-icons",
    name: "Tree-Shake Icon Library",
    category: "tree_shaking",
    description: "Import only used icons instead of entire icon library",
    impact: "medium",
    effort: "low",
    expectedGain: "-15KB gzipped JS",
    steps: [
      "Replace import { * } from 'lucide-react' with individual imports",
      "Use @svgr/webpack for custom SVG icons",
      "Audit unused icon imports with bundle analyzer",
    ],
    affectedRoutes: ["*"],
  },
];

// =============================================================================
// TYPES — BENCHMARK
// =============================================================================

export interface PerfBenchmark {
  id: string;
  metric: string;
  /** Measured on this device profile */
  device: string;
  /** Measured on this network profile */
  network: string;
  /** Value before optimization */
  before: number;
  /** Value after optimization */
  after: number;
  unit: string;
  /** Improvement percentage */
  improvementPct: number;
  /** Which optimization produced this gain */
  optimizationId: string;
}

/** Generate a benchmark entry */
export function createBenchmark(
  metric: string,
  device: string,
  network: string,
  before: number,
  after: number,
  unit: string,
  optimizationId: string,
): PerfBenchmark {
  return {
    id: `bench-${metric}-${device}-${network}`.replace(/\s+/g, "-").toLowerCase(),
    metric,
    device,
    network,
    before,
    after,
    unit,
    improvementPct: before > 0 ? Math.round(((before - after) / before) * 100) : 0,
    optimizationId,
  };
}

export const EXPECTED_BENCHMARKS: PerfBenchmark[] = [
  createBenchmark("Initial JS (gzip)", "Moto G Power", "Museum WiFi Congested", 95, 58, "KB", "rsc-static-content"),
  createBenchmark("Hydration Time", "Moto G Power", "Museum WiFi Congested", 1200, 700, "ms", "rsc-static-content"),
  createBenchmark("LCP", "Pixel 6a", "Museum WiFi Good", 2400, 1800, "ms", "image-optimization"),
  createBenchmark("INP", "Galaxy A14", "Museum WiFi Congested", 280, 140, "ms", "audio-player-inline"),
  createBenchmark("Tap-to-Play", "iPhone SE", "Museum WiFi Good", 350, 90, "ms", "audio-player-inline"),
  createBenchmark("Stop Transition", "Moto G Power", "Museum WiFi Congested", 800, 250, "ms", "prefetch-next-stop"),
  createBenchmark("Audio Start (Cached)", "Galaxy A14", "Museum WiFi Good", 600, 200, "ms", "sw-cache-strategy"),
  createBenchmark("FCP", "Moto G Power", "3G Inside Museum", 3800, 2400, "ms", "font-optimization"),
  createBenchmark("Total JS (gzip)", "All", "All", 135, 88, "KB", "tree-shake-icons"),
  createBenchmark("CLS", "All", "All", 0.12, 0.03, "score", "image-optimization"),
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get budgets by category */
export function getBudgetsByCategory(category: MobilePerfBudget["category"]): MobilePerfBudget[] {
  return MOBILE_PERF_BUDGETS.filter((b) => b.category === category);
}

/** Get budgets for a specific device tier */
export function getBudgetsForDevice(tier: MobilePerfBudget["deviceTier"]): MobilePerfBudget[] {
  return MOBILE_PERF_BUDGETS.filter((b) => b.deviceTier === tier || b.deviceTier === "all");
}

/** Get blocking budgets only */
export function getBlockingBudgets(): MobilePerfBudget[] {
  return MOBILE_PERF_BUDGETS.filter((b) => b.enforcement === "block");
}

/** Check a single budget against an actual measurement */
export function checkBudget(budget: MobilePerfBudget, actual: number): {
  passed: boolean;
  budget: number;
  actual: number;
  overBy: number;
  overByPct: number;
} {
  const passed = actual <= budget.budget;
  return {
    passed,
    budget: budget.budget,
    actual,
    overBy: passed ? 0 : actual - budget.budget,
    overByPct: passed ? 0 : Math.round(((actual - budget.budget) / budget.budget) * 100),
  };
}

/** Get strategies sorted by impact/effort ratio */
export function getStrategiesByROI(): OptimizationStrategy[] {
  const impactScore = { high: 3, medium: 2, low: 1 };
  const effortScore = { low: 3, medium: 2, high: 1 };
  return [...OPTIMIZATION_STRATEGIES].sort(
    (a, b) => (impactScore[b.impact] * effortScore[b.effort]) - (impactScore[a.impact] * effortScore[a.effort]),
  );
}

/** Get the appropriate network profile for current conditions */
export function selectNetworkProfile(
  effectiveType: string | undefined,
  downlink: number | undefined,
  rtt: number | undefined,
): NetworkProfile {
  if (!effectiveType && !downlink) return MUSEUM_NETWORK_PROFILES[1]; // Default: congested WiFi

  if (effectiveType === "2g" || (downlink && downlink < 0.5)) return MUSEUM_NETWORK_PROFILES[4]; // 3G
  if (effectiveType === "3g" || (downlink && downlink < 2)) return MUSEUM_NETWORK_PROFILES[4]; // 3G
  if (effectiveType === "4g" && rtt && rtt > 150) return MUSEUM_NETWORK_PROFILES[1]; // Congested WiFi
  if (effectiveType === "4g") return MUSEUM_NETWORK_PROFILES[0]; // Good WiFi

  return MUSEUM_NETWORK_PROFILES[1]; // Default: congested WiFi
}
