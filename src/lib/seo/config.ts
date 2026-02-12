/**
 * =============================================================================
 * SEO CONFIGURATION
 * =============================================================================
 *
 * Central source of truth for all SEO-related constants:
 * - Site URL, name, descriptions
 * - Default OpenGraph / Twitter card settings
 * - Canonical URL builder
 * - Structured data defaults
 *
 * =============================================================================
 */

// =============================================================================
// SITE CONSTANTS
// =============================================================================

export const SITE_NAME = "MuseStream";
export const SITE_TAGLINE = "AI-Powered Audio Tours for Every Museum";
export const SITE_DESCRIPTION =
  "Discover museum tours near you. Put on headphones, pick a museum, and let MuseStream guide you with personalized audio narration through the world's greatest art and cultural collections.";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://musestream.app";

export const SITE_LOCALE = "en_US";
export const SITE_TWITTER_HANDLE = "@musestream";

// =============================================================================
// CANONICAL URL BUILDER
// =============================================================================

/**
 * Build an absolute canonical URL from a relative path.
 * Strips trailing slashes for consistency.
 */
export function canonicalUrl(path = ""): string {
  const base = SITE_URL.replace(/\/+$/, "");
  const clean = path.replace(/\/+$/, "");
  if (!clean || clean === "/") return base;
  return `${base}${clean.startsWith("/") ? clean : `/${clean}`}`;
}

// =============================================================================
// DEFAULT OG IMAGE
// =============================================================================

export const DEFAULT_OG_IMAGE = {
  url: `${SITE_URL}/og-default.png`,
  width: 1200,
  height: 630,
  alt: "MuseStream — AI-Powered Audio Tours for Every Museum",
  type: "image/png",
};

// =============================================================================
// DEFAULT METADATA TEMPLATE
// =============================================================================

import type { Metadata } from "next";

export function buildMetadata(overrides: Partial<Metadata> & {
  title?: string;
  description?: string;
  path?: string;
  ogImage?: string;
  noIndex?: boolean;
} = {}): Metadata {
  const title = overrides.title
    ? `${overrides.title} | ${SITE_NAME}`
    : `${SITE_NAME} — ${SITE_TAGLINE}`;
  const description = overrides.description || SITE_DESCRIPTION;
  const url = canonicalUrl(overrides.path);

  return {
    title,
    description,
    metadataBase: new URL(SITE_URL),
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "website",
      locale: SITE_LOCALE,
      url,
      siteName: SITE_NAME,
      title,
      description,
      images: overrides.ogImage
        ? [{ url: overrides.ogImage, width: 1200, height: 630, alt: title }]
        : [DEFAULT_OG_IMAGE],
      ...(overrides.openGraph || {}),
    },
    twitter: {
      card: "summary_large_image",
      site: SITE_TWITTER_HANDLE,
      title,
      description,
      images: overrides.ogImage ? [overrides.ogImage] : [DEFAULT_OG_IMAGE.url],
      ...(overrides.twitter || {}),
    },
    robots: overrides.noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" as const, "max-video-preview": -1 },
    ...(overrides.other ? { other: overrides.other } : {}),
  };
}

// =============================================================================
// CITY SLUG HELPERS
// =============================================================================

/**
 * Convert a city name to a URL-safe slug.
 * "New York" → "new-york"
 * "Washington D.C." → "washington-dc"
 */
export function cityToSlug(city: string): string {
  return city
    .toLowerCase()
    .replace(/['']/g, "")
    .replace(/\./g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Convert a slug back to a display name.
 * "new-york" → "New York"
 */
export function slugToCity(slug: string): string {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Build the landing page path for a city.
 * "New York" → "/new-york-museum-tours"
 */
export function cityLandingPath(city: string): string {
  return `/${cityToSlug(city)}-museum-tours`;
}

/**
 * Build the museum profile path.
 * "met" → "/museums/met"
 */
export function museumProfilePath(slug: string): string {
  return `/museums/${slug}`;
}

/**
 * Build a blog post path.
 * "top-10-hidden-gems-at-the-met" → "/blog/top-10-hidden-gems-at-the-met"
 */
export function blogPostPath(slug: string): string {
  return `/blog/${slug}`;
}
