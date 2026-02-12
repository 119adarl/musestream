import type { NextConfig } from "next";
import { buildHeaderRules } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  // ═══════════════════════════════════════════════════════════════════════
  // IMAGE OPTIMIZATION — Core Web Vitals: LCP
  // ═══════════════════════════════════════════════════════════════════════
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "commons.wikimedia.org",
        port: "",
        pathname: "/**",
      },
    ],
    // Modern formats for smaller payloads (LCP optimization)
    formats: ["image/avif", "image/webp"],
    // Limit generated sizes to what we actually use
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    // Minimize layout shift (CLS optimization)
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CORE WEB VITALS OPTIMIZATIONS
  // ═══════════════════════════════════════════════════════════════════════

  // Enable gzip + brotli compression (FID optimization)
  compress: true,

  // Enable React strict mode for better hydration (CLS)
  reactStrictMode: true,

  // SWC minification (faster builds, smaller bundles → better FID)
  swcMinify: true,

  // Experimental optimizations
  experimental: {
    // Optimize CSS loading (CLS optimization — prevents FOUC)
    optimizeCss: true,
    // Optimize package imports (reduces bundle size → better FID/LCP)
    optimizePackageImports: [
      "lucide-react",
      "framer-motion",
      "@sentry/nextjs",
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // SECURITY HEADERS + CACHE HEADERS
  // ═══════════════════════════════════════════════════════════════════════
  //
  // All security headers (CSP, Permissions-Policy, X-Frame-Options, etc.)
  // and cache headers are defined in src/lib/security-headers.ts.
  //
  // Key features:
  //   - Strict CSP with 'strict-dynamic' for script loading
  //   - Route-specific Permissions-Policy: camera=(self) ONLY on /visit,
  //     /quick, /start routes (scan/AR/QR); camera=() everywhere else
  //   - Microphone and geolocation allowed on self (voice input, location)
  //   - No 'unsafe-eval' anywhere
  //
  // See src/lib/security-headers.ts for full documentation.
  // See tests/security-headers.test.ts for regression tests.
  // ═══════════════════════════════════════════════════════════════════════
  async headers() {
    return buildHeaderRules();
  },

  // ═══════════════════════════════════════════════════════════════════════
  // REDIRECTS — SEO: no broken links, preserve link equity
  // ═══════════════════════════════════════════════════════════════════════
  async redirects() {
    return [
      // Redirect old paths to new SEO-friendly ones
      {
        source: "/museum/:slug",
        destination: "/museums/:slug",
        permanent: true,
      },
      {
        source: "/tour/:slug",
        destination: "/museums/:slug",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
