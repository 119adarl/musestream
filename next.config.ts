import type { NextConfig } from "next";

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
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Prevent the page from being embedded in an iframe (clickjacking)
          { key: "X-Frame-Options", value: "DENY" },
          // Prevent MIME type sniffing
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Enable strict referrer policy (don't leak URLs)
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // DNS prefetch control (speeds up external requests)
          { key: "X-DNS-Prefetch-Control", value: "on" },
          // Permissions policy — restrict sensitive APIs
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=(self), interest-cohort=()",
          },
        ],
      },
      {
        // API routes: no caching
        source: "/api/(.*)",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        // Static assets: aggressive caching (LCP optimization)
        source: "/_next/static/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Font files: long cache (CLS — prevents font swap layout shift)
        source: "/fonts/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // ISR pages: stale-while-revalidate for instant loads
        source: "/museums/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        // City landing pages
        source: "/:slug*-museum-tours",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=21600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        // Blog pages
        source: "/blog/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=14400, stale-while-revalidate=86400",
          },
        ],
      },
    ];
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
