/**
 * =============================================================================
 * SEO — PUBLIC API
 * =============================================================================
 *
 * Unified export for all SEO utilities.
 * =============================================================================
 */

// ── Config ─────────────────────────────────────────────────
export {
  SITE_NAME,
  SITE_TAGLINE,
  SITE_DESCRIPTION,
  SITE_URL,
  SITE_LOCALE,
  SITE_TWITTER_HANDLE,
  DEFAULT_OG_IMAGE,
  canonicalUrl,
  buildMetadata,
  cityToSlug,
  slugToCity,
  cityLandingPath,
  museumProfilePath,
  blogPostPath,
} from "./config";

// ── Structured Data (JSON-LD) ──────────────────────────────
export {
  jsonLd,
  organizationSchema,
  websiteSchema,
  touristAttractionSchema,
  touristTripSchema,
  breadcrumbSchema,
  faqSchema,
  blogPostingSchema,
  localBusinessListSchema,
} from "./structured-data";

export type {
  MuseumStructuredData,
  TourStructuredData,
  Breadcrumb,
  FAQItem,
  BlogPostStructuredData,
} from "./structured-data";

// ── City Landing Page Data ─────────────────────────────────
export {
  getAllCities,
  getMuseumsForCity,
  getCityPageData,
} from "./city-data";

export type { CityPageData } from "./city-data";
